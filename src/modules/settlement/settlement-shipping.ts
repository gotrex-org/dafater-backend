import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { computeVehicleProfits } from '../../common/vehicle-profit';

const r2 = (n: number) => (n < 0 ? -Math.round(-n * 100) / 100 : Math.round(n * 100) / 100);
const day = (d: Date) => d.toISOString().slice(0, 10);

const MANIFEST_SELECT = {
  id: true, uid: true, no: true, date: true, vehicleNo: true, vehicleLabel: true, trailerNo: true,
  driverName: true, clientName: true,
  invoice: { select: { no: true } }, deal: { select: { no: true } },
} as const;

/**
 * تصفية الشحن (خيار مع أي طريقة) — زي الأصناف في التصفية الثابتة بالظبط، بس على العربيات
 * (كشوف العربيات): صاحب الاسم أو المالك يختار العربية، والمالك يوافق بكتابة المبلغ النقدي
 * لها، وبعدها تترحّل لكشف الحساب مع الأصناف (PartnerPosting) والمبلغ يتثبّت. المبلغ بيتخصم
 * من صافي الأرباح والخسائر. ربح العربية بيظهر للمالك للمعلومة بس، ومش داخل في الحساب.
 */
@Injectable()
export class SettlementShipping {
  constructor(private prisma: PrismaService) {}

  /** ربح كل عربية (نفس كشف العربية) — للمالك بس، للمعلومة وهو بيكتب المبلغ. */
  private async profits(manifestIds: number[] | null) {
    const rows = await computeVehicleProfits(this.prisma, manifestIds ? { id: { in: manifestIds } } : {});
    return new Map(rows.map((v) => [v.id, v.unassignedCharges.length ? null : r2(v.profit)]));
  }

  private base(m: {
    uid: string; no: string; date: Date; vehicleNo: string | null; vehicleLabel: string | null; trailerNo: string | null;
    driverName: string | null; clientName: string | null; invoice: { no: string } | null; deal: { no: string } | null;
  }) {
    return {
      id: m.uid,
      no: m.no,
      date: day(m.date),
      vehicleNo: m.vehicleNo,
      vehicleLabel: m.vehicleLabel,
      trailerNo: m.trailerNo,
      driverName: m.driverName,
      clientName: m.clientName,
      invoiceNo: m.invoice?.no ?? m.deal?.no ?? null,
    };
  }

  /** عربيات الاسم المختارة، الأحدث أولاً. `withProfit` للمالك. */
  async list(partnerId: number, withProfit: boolean) {
    const rows = await this.prisma.partnerManifest.findMany({
      where: { partnerId },
      include: { manifest: { select: MANIFEST_SELECT }, posting: { select: { id: true, uid: true, no: true, date: true } } },
    });
    const profit = withProfit && rows.length ? await this.profits(rows.map((r) => r.manifestId)) : new Map<string, number | null>();
    return rows
      .map((r) => {
        const posted = r.posting != null && r.postedAmount != null;
        const raw = posted ? r.postedAmount! : r.approved ? r.amount : null;
        return {
          ...this.base(r.manifest),
          rowId: r.id,
          approved: r.approved,
          // اتكتب لها مبلغ → جاهزة للترحيل
          priced: r.approved && r.amount != null,
          posted,
          posting: r.posting ? { id: r.posting.uid, no: r.posting.no, date: r.posting.date } : null,
          postingRowId: r.postingId,
          amount: raw == null ? null : r2(raw),
          rawAmount: raw ?? 0,
          /** ربح العربية — للمالك بس (null = غير معروف أو مخفي) */
          profit: profit.get(r.manifest.uid) ?? null,
        };
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no));
  }

  /** كل كشوف العربيات للاختيار، ومعلّم على المختارة (وموافق عليها ولا لأ). */
  async candidates(partnerId: number, withProfit: boolean) {
    const [manifests, picked, profit] = await Promise.all([
      this.prisma.manifest.findMany({ orderBy: [{ date: 'desc' }, { id: 'desc' }], select: MANIFEST_SELECT }),
      this.prisma.partnerManifest.findMany({ where: { partnerId }, select: { manifestId: true, approved: true } }),
      withProfit ? this.profits(null) : Promise.resolve(new Map<string, number | null>()),
    ]);
    const mark = new Map(picked.map((p) => [p.manifestId, p.approved]));
    return manifests.map((m) => ({
      ...this.base(m),
      selected: mark.has(m.id),
      approved: mark.get(m.id) === true,
      profit: profit.get(m.uid) ?? null,
    }));
  }

  /** المالك يضيف موافقاً عليها (من غير مبلغ لسه)، وصاحب الاسم يضيف فتستنى موافقة المالك. */
  async add(partnerId: number, manifestUids: string[], approved: boolean) {
    const manifests = await this.prisma.manifest.findMany({ where: { uid: { in: manifestUids } }, select: { id: true } });
    if (!manifests.length) throw new BadRequestException('لم يتم العثور على العربيات المحددة');
    const res = await this.prisma.partnerManifest.createMany({
      data: manifests.map((m) => ({ partnerId, manifestId: m.id, approved })),
      skipDuplicates: true,
    });
    return { added: res.count, skipped: manifestUids.length - res.count };
  }

  private async row(partnerId: number, manifestUid: string) {
    const row = await this.prisma.partnerManifest.findFirst({ where: { partnerId, manifest: { uid: manifestUid } } });
    if (!row) throw new NotFoundException('هذه العربية غير محددة في التصفية');
    return row;
  }

  /** إزالة عربية — للمالك. المرحّلة لا تُزال إلا بعد حذف الترحيل. */
  async remove(partnerId: number, manifestUid: string) {
    const row = await this.row(partnerId, manifestUid);
    if (row.postingId) throw new BadRequestException('العربية مرحّلة لكشف الحساب. احذف الترحيل أولاً');
    await this.prisma.partnerManifest.delete({ where: { id: row.id } });
    return { ok: true };
  }

  /**
   * كتابة المبلغ النقدي للعربية — وده الموافقة لو صاحب الاسم هو اللي أضافها. المرحّلة
   * (من الأرشيف) مبلغها المثبّت بيتعدّل معاه، والترحيل نفسه زي ما هو.
   */
  async setAmount(partnerId: number, manifestUid: string, amount: number) {
    if (!(amount > 0)) throw new BadRequestException('المبلغ يجب أن يكون أكبر من صفر');
    const row = await this.row(partnerId, manifestUid);
    const posted = row.postingId != null;
    await this.prisma.partnerManifest.update({
      where: { id: row.id },
      data: { amount: r2(amount), approved: true, ...(posted ? { postedAmount: r2(amount) } : {}) },
    });
    return { posted };
  }
}
