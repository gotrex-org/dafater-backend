import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { computeVehicleProfits } from '../../common/vehicle-profit';

const r2 = (n: number) => (n < 0 ? -Math.round(-n * 100) / 100 : Math.round(n * 100) / 100);
const day = (d: Date) => d.toISOString().slice(0, 10);

type ProfitRow = Awaited<ReturnType<typeof computeVehicleProfits>>[number];

/**
 * تصفية الشحن: المالك يختار عربيات (كشوف عربيات)، ونصيب الاسم من كل عربية =
 * صافي ربحها × نسبته (Partner.shippingPercent). الربح نفس قسم «تكاليف الشحن» في كشف
 * العربية (vehicle-profit.ts): بنود الشحن على العملاء − الإيجار والجمرك والتحميل والشفتنة
 * والناولون. الخسارة عليه بنفس النسبة.
 *
 * العربية غير المحسوبة لا تُحسب بصفر: فاتورة عليها أكتر من عربية وفيها بنود شحن غير
 * مربوطة بعربية — ربح العربية غير معروف لحد ما البنود تتربط.
 */
@Injectable()
export class SettlementShipping {
  constructor(private prisma: PrismaService) {}

  private row(v: ProfitRow, percent: number, extra: { rowId?: number; selected?: boolean }) {
    const unassigned = v.unassignedCharges.length;
    const computable = unassigned === 0;
    const rawShare = computable ? (v.profit * percent) / 100 : null;
    return {
      id: v.id,
      rowId: extra.rowId,
      selected: extra.selected,
      no: v.no,
      date: day(v.date),
      vehicleNo: v.vehicleNo,
      trailerNo: v.trailerNo,
      vehicleLabel: v.vehicleLabel,
      driverName: v.driverName,
      clientName: v.clientName,
      invoiceNo: v.invoice?.no ?? v.deal?.no ?? null,
      revenue: r2(v.revenueTotal),
      costs: r2(v.costs),
      profit: computable ? r2(v.profit) : null,
      rawProfit: computable ? v.profit : null,
      percent,
      share: rawShare === null ? null : r2(rawShare),
      rawShare,
      /** بنود شحن على الفاتورة غير مربوطة بعربية — العربية غير محسوبة */
      unassigned,
      computable,
    };
  }

  /** عربيات الاسم المختارة بحسابها، الأحدث أولاً. */
  async compute(partner: { id: number; shippingPercent: number }) {
    const picked = await this.prisma.partnerManifest.findMany({
      where: { partnerId: partner.id },
      select: { id: true, manifestId: true },
    });
    if (!picked.length) return [];
    const rowOf = new Map(picked.map((p) => [p.manifestId, p.id]));
    const ids = await this.prisma.manifest.findMany({
      where: { id: { in: [...rowOf.keys()] } },
      select: { id: true, uid: true },
    });
    const rowByUid = new Map(ids.map((m) => [m.uid, rowOf.get(m.id)!]));
    const profits = await computeVehicleProfits(this.prisma, { id: { in: [...rowOf.keys()] } });
    return profits.map((v) => this.row(v, partner.shippingPercent, { rowId: rowByUid.get(v.id) }));
  }

  /** كل كشوف العربيات للاختيار، ومعلّم على الداخلة في تصفية الاسم. */
  async candidates(partner: { id: number; shippingPercent: number }) {
    const [profits, picked] = await Promise.all([
      computeVehicleProfits(this.prisma, {}),
      this.prisma.partnerManifest.findMany({ where: { partnerId: partner.id }, select: { manifest: { select: { uid: true } } } }),
    ]);
    const selected = new Set(picked.map((p) => p.manifest.uid));
    return profits.map((v) => {
      const { rowId, rawProfit, rawShare, ...rest } = this.row(v, partner.shippingPercent, { selected: selected.has(v.id) });
      return rest;
    });
  }

  async add(partnerId: number, manifestUids: string[]) {
    const manifests = await this.prisma.manifest.findMany({ where: { uid: { in: manifestUids } }, select: { id: true } });
    if (!manifests.length) throw new BadRequestException('لم يتم العثور على العربيات المحددة');
    const res = await this.prisma.partnerManifest.createMany({
      data: manifests.map((m) => ({ partnerId, manifestId: m.id })),
      skipDuplicates: true,
    });
    return { added: res.count, skipped: manifestUids.length - res.count };
  }

  /** إزالة عربية من التصفية — سطر نصيبها في حسابه بيتحذف معها (onDelete: Cascade). */
  async remove(partnerId: number, manifestUid: string) {
    const m = await this.prisma.manifest.findUnique({ where: { uid: manifestUid }, select: { id: true } });
    if (!m) throw new NotFoundException('العربية غير موجودة');
    await this.prisma.partnerManifest.deleteMany({ where: { partnerId, manifestId: m.id } });
    return { ok: true };
  }
}
