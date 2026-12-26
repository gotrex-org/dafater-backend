import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { normalizeAr } from '../settlement/settlement-items.repository';
import {
  ContractorDto, ContractorLoadDto, ContractorStatementQueryDto, ContractorTripDto, PayContractorDto,
  UpdateContractorDto, UpdateContractorTripDto,
} from './dto/contractors.dto';

/** ناولون نقلة: له على المقاول، بدون خزنة، ويتحسب مصروف «ناولون داخلي» (reports.service). */
export const CONTRACTOR_TRIP_TYPE = 'ناولون مقاول';
/** دفعة للمقاول من الخزنة: عليه، بتقلّل اللي له. */
export const CONTRACTOR_PAY_TYPE = 'سداد مقاول';

const DAY = 86400000;

/**
 * النوالين الداخلية — مقاولين النقل. كل مقاول طرف بدور CONTRACTOR بحساب جاري:
 *   النقلة (ContractorTrip) = عربية بمسمّى بضاعتها وحمولتها بالكراتين وناولونها،
 *   وظلها حركة «ناولون مقاول» له. الدفعات من الخزنة عليه، فالرصيد = له − المدفوع.
 * «المستحق» في الشاشة موجب = له، وسالب = عليه (أخد زيادة).
 */
@Injectable()
export class ContractorsService {
  constructor(private prisma: PrismaService) {}

  private async requireContractor(uid: string) {
    const p = await this.prisma.party.findFirst({ where: { uid, role: 'CONTRACTOR' } });
    if (!p) throw new NotFoundException('المقاول غير موجود');
    return p;
  }

  /** المستحق للمقاول (موجب = له) من الافتتاحي وكل حركاته، أو قبل تاريخ معيّن. */
  private async dueOf(partyIds: number[], before?: Date) {
    const sums = await this.prisma.transaction.groupBy({
      by: ['partyId'],
      where: { partyId: { in: partyIds }, ...(before ? { date: { lt: before } } : {}) },
      _sum: { debit: true, credit: true },
    });
    return new Map(sums.map((s) => [s.partyId!, (s._sum.credit || 0) - (s._sum.debit || 0)]));
  }

  async list() {
    const parties = await this.prisma.party.findMany({
      where: { role: 'CONTRACTOR', hidden: false },
      orderBy: { name: 'asc' },
      select: { id: true, uid: true, name: true, phone: true, note: true, opening: true, _count: { select: { contractorTrips: true } } },
    });
    const due = await this.dueOf(parties.map((p) => p.id));
    return parties.map(({ id, opening, _count, ...p }) => ({
      ...p,
      trips: _count.contractorTrips,
      due: (due.get(id) ?? 0) - (opening || 0),
    }));
  }

  async create(dto: ContractorDto) {
    const name = dto.name.trim();
    const dup = await this.prisma.party.findFirst({ where: { name, role: 'CONTRACTOR' } });
    if (dup) throw new ConflictException('يوجد مقاول بنفس الاسم');
    return this.prisma.party.create({
      data: { name, role: 'CONTRACTOR', phone: dto.phone?.trim() || null, note: dto.note?.trim() || null },
      select: { uid: true, name: true },
    });
  }

  async update(uid: string, dto: UpdateContractorDto) {
    const p = await this.requireContractor(uid);
    if (dto.name !== undefined) {
      const dup = await this.prisma.party.findFirst({ where: { name: dto.name.trim(), role: 'CONTRACTOR', NOT: { id: p.id } } });
      if (dup) throw new ConflictException('يوجد مقاول بنفس الاسم');
    }
    return this.prisma.party.update({
      where: { id: p.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
        ...(dto.note !== undefined ? { note: dto.note.trim() || null } : {}),
      },
      select: { uid: true, name: true },
    });
  }

  /** الحذف للمقاول اللي ملوش حركات بس، عشان الخزنة والأرباح ماتتغيرش. */
  async remove(uid: string) {
    const p = await this.requireContractor(uid);
    const count = await this.prisma.transaction.count({ where: { partyId: p.id } });
    if (count) throw new BadRequestException('لا يمكن حذف مقاول له نقلات أو دفعات. احذف حركاته أولاً');
    await this.prisma.party.delete({ where: { id: p.id } });
    return { ok: true };
  }

  /** صفحة المقاول: رصيده الحالي، وكشف الفترة بالرصيد التراكمي (الأحدث فوق). النقلة سطر واحد. */
  async statement(uid: string, q: ContractorStatementQueryDto) {
    const p = await this.requireContractor(uid);
    const from = q.from ? new Date(q.from) : undefined;
    const toEnd = q.to ? new Date(new Date(q.to).getTime() + DAY) : undefined;
    const all = await this.dueOf([p.id]);
    const before = from ? (await this.dueOf([p.id], from)).get(p.id) ?? 0 : 0;
    const opening = before - (p.opening || 0);

    const txs = await this.prisma.transaction.findMany({
      where: {
        partyId: p.id,
        ...(from || toEnd ? { date: { ...(from ? { gte: from } : {}), ...(toEnd ? { lt: toEnd } : {}) } } : {}),
      },
      orderBy: [{ date: 'asc' }, { id: 'asc' }],
      select: {
        uid: true, date: true, type: true, debit: true, credit: true, note: true, contractorTripId: true,
        treasury: { select: { uid: true, name: true } },
      },
    });
    const tripIds = [...new Set(txs.map((t) => t.contractorTripId).filter((x): x is number => x != null))];
    const trips = new Map((await this.prisma.contractorTrip.findMany({
      where: { id: { in: tripIds } },
      select: {
        id: true, uid: true, name: true, cartons: true, amount: true, note: true,
        loads: {
          orderBy: { id: 'asc' },
          select: { qty: true, amount: true, invoice: { select: { uid: true, no: true } }, product: { select: { uid: true, name: true, unit: true } } },
        },
      },
    })).map((t) => [t.id, t]));

    type Row = Omit<(typeof txs)[number], 'contractorTripId'> & { contractorTrip: unknown; balance: number };
    const rows: Row[] = [];
    const byTrip = new Map<number, Row>();
    let balance = opening;
    for (const { contractorTripId, ...t } of txs) {
      const trip = contractorTripId != null ? trips.get(contractorTripId) : undefined;
      const existing = contractorTripId != null ? byTrip.get(contractorTripId) : undefined;
      balance += (t.credit || 0) - (t.debit || 0);
      if (existing) {
        existing.credit += t.credit || 0;
        existing.debit += t.debit || 0;
        existing.balance = balance;
        continue;
      }
      const row: Row = {
        ...t,
        contractorTrip: trip ? { uid: trip.uid, name: trip.name, cartons: trip.cartons, amount: trip.amount, note: trip.note, loads: trip.loads } : null,
        balance,
      };
      rows.push(row);
      if (contractorTripId != null) byTrip.set(contractorTripId, row);
    }
    return {
      contractor: { uid: p.uid, name: p.name, phone: p.phone, note: p.note },
      due: (all.get(p.id) ?? 0) - (p.opening || 0),
      opening,
      closing: balance,
      totals: {
        freight: rows.reduce((s, r) => s + (r.credit || 0), 0),
        paid: rows.reduce((s, r) => s + (r.debit || 0), 0),
        trips: byTrip.size,
      },
      rows: rows.reverse(),
    };
  }

  /** الكمية المحمّلة قبل كده لكل (فاتورة، صنف)، مع استبعاد نقلة بتتعدل. */
  private async loadedQty(pairs: { invoiceId: number; productId: number }[], excludeTripId?: number) {
    if (!pairs.length) return new Map<string, number>();
    const rows = await this.prisma.contractorTripLoad.groupBy({
      by: ['invoiceId', 'productId'],
      where: {
        invoiceId: { in: [...new Set(pairs.map((x) => x.invoiceId))] },
        productId: { in: [...new Set(pairs.map((x) => x.productId))] },
        ...(excludeTripId ? { NOT: { tripId: excludeTripId } } : {}),
      },
      _sum: { qty: true },
    });
    return new Map(rows.map((r) => [`${r.invoiceId}:${r.productId}`, r._sum.qty || 0]));
  }

  /**
   * اختيار الحمولة زي «اختيار الأصناف» في التصفية: يُكتب اسم الصنف (أو رقم الفاتورة) مع فلتر
   * تواريخ، فتظهر كل فواتير الشراء اللي فيها الصنف — سطر لكل (فاتورة، صنف) بكميته، واللي
   * اتحمّل منه على نقلات قبل كده، والمتاح. المحمّل بالكامل بيظهر بعلامة ومايتختارش.
   */
  async loadable(search?: string, from?: string, to?: string, excludeTripUid?: string) {
    const words = normalizeAr(search ?? '').split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const exclude = excludeTripUid ? await this.prisma.contractorTrip.findUnique({ where: { uid: excludeTripUid }, select: { id: true } }) : null;
    const date = from || to
      ? { date: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lt: new Date(new Date(to).getTime() + DAY) } : {}) } }
      : {};
    const items = await this.prisma.invoiceItem.findMany({
      where: { qty: { gt: 0 }, product: { service: false }, invoice: { kind: 'PURCHASE', fake: false, pending: false, ...date } },
      orderBy: [{ invoice: { date: 'desc' } }, { invoiceId: 'desc' }, { id: 'asc' }],
      select: {
        qty: true, productId: true, invoiceId: true,
        product: { select: { uid: true, name: true, unit: true } },
        invoice: {
          select: {
            uid: true, no: true, date: true, party: { select: { name: true } },
            // «سجّلها»: أول مستخدم سجّل حركة الفاتورة
            transactions: { where: { createdById: { not: null } }, select: { createdBy: { select: { name: true } } }, orderBy: { id: 'asc' }, take: 1 },
          },
        },
      },
    });
    const rows = new Map<string, {
      invoiceId: string; invoiceNo: string; date: Date; supplierName: string; buyer: string | null;
      productId: string; productName: string; unit: string | null; qty: number; loaded: number; remaining: number;
      _inv: number; _prod: number;
    }>();
    for (const it of items) {
      const byName = words.every((w) => normalizeAr(it.product.name).includes(w));
      const byNo = words.length === 1 && it.invoice.no === words[0];
      if (!byName && !byNo) continue;
      const k = `${it.invoiceId}:${it.productId}`;
      const r = rows.get(k);
      if (r) { r.qty += it.qty; continue; }
      rows.set(k, {
        invoiceId: it.invoice.uid, invoiceNo: it.invoice.no, date: it.invoice.date,
        supplierName: it.invoice.party?.name ?? '', buyer: it.invoice.transactions[0]?.createdBy?.name ?? null,
        productId: it.product.uid, productName: it.product.name, unit: it.product.unit ?? null,
        qty: it.qty, loaded: 0, remaining: 0, _inv: it.invoiceId, _prod: it.productId,
      });
    }
    const list = [...rows.values()].slice(0, 200);
    const loaded = await this.loadedQty(list.map((r) => ({ invoiceId: r._inv, productId: r._prod })), exclude?.id);
    return list.map(({ _inv, _prod, ...r }) => {
      const l = loaded.get(`${_inv}:${_prod}`) ?? 0;
      return { ...r, loaded: l, remaining: Math.max(0, r.qty - l) };
    });
  }

  /**
   * يتحقق من سطور الحمولة: فاتورة شراء حقيقية، والصنف فيها، والكمية مش أكتر من المتبقي
   * (اللي ماتحمّلش على نقلة تانية). يرجّع السطور مجمّعة بالأرقام الداخلية.
   */
  private async resolveLoads(loads: ContractorLoadDto[], excludeTripId?: number) {
    const merged = new Map<string, ContractorLoadDto>();
    for (const l of loads) {
      const k = `${l.invoiceId}:${l.productId}`;
      const prev = merged.get(k);
      merged.set(k, prev ? { ...prev, qty: prev.qty + l.qty } : { ...l });
    }
    const list = [...merged.values()];
    const invoices = await this.prisma.invoice.findMany({
      where: { uid: { in: [...new Set(list.map((l) => l.invoiceId))] }, kind: 'PURCHASE', fake: false, pending: false },
      select: { id: true, uid: true, no: true, items: { select: { qty: true, productId: true, product: { select: { uid: true, name: true } } } } },
    });
    const invByUid = new Map(invoices.map((i) => [i.uid, i]));
    const out: { invoiceId: number; productId: number; qty: number; total: number; label: string }[] = [];
    for (const l of list) {
      const inv = invByUid.get(l.invoiceId);
      if (!inv) throw new BadRequestException('فاتورة الشراء غير موجودة');
      const items = inv.items.filter((it) => it.product.uid === l.productId);
      if (!items.length) throw new BadRequestException(`الصنف غير موجود في فاتورة الشراء #${inv.no}`);
      out.push({
        invoiceId: inv.id, productId: items[0].productId, qty: l.qty, total: items.reduce((s, it) => s + it.qty, 0),
        label: `${items[0].product.name} — فاتورة شراء #${inv.no}`,
      });
    }
    const loaded = await this.loadedQty(out, excludeTripId);
    for (const l of out) {
      const remaining = l.total - (loaded.get(`${l.invoiceId}:${l.productId}`) ?? 0);
      if (l.qty > remaining + 1e-9) {
        throw new BadRequestException(remaining > 0
          ? `الكمية المتاحة من ${l.label} هي ${remaining} فقط`
          : `${l.label} محمّل بالكامل على نقلة سابقة`);
      }
    }
    return out;
  }

  /** ناولون العربية على الحمولة بالكرتونة؛ آخر سطر ياخد فرق التقريب. */
  private split(amount: number, loads: { qty: number }[]) {
    const total = loads.reduce((s, l) => s + l.qty, 0);
    let used = 0;
    return loads.map((l, i) => {
      if (i === loads.length - 1) return Math.round((amount - used) * 100) / 100;
      const v = Math.round((amount * l.qty / total) * 100) / 100;
      used += v;
      return v;
    });
  }

  /** يكتب سطور الحمولة وحركاتها (حركة «ناولون مقاول» لكل سطر، مربوطة بالصنف). */
  private async writeLoads(
    db: Prisma.TransactionClient,
    trip: { id: number; partyId: number; date: Date; name: string; amount: number },
    loads: { invoiceId: number; productId: number; qty: number; label: string }[],
    userIntId?: number | null,
  ) {
    const shares = this.split(trip.amount, loads);
    for (let i = 0; i < loads.length; i++) {
      const l = loads[i];
      const load = await db.contractorTripLoad.create({
        data: { tripId: trip.id, invoiceId: l.invoiceId, productId: l.productId, qty: l.qty, amount: shares[i] },
      });
      // نقلة بدون ناولون بعد: الحمولة محفوظة، والحركة تتكتب لما المبلغ يتسجّل من تعديل النقلة.
      if (!(shares[i] > 0)) continue;
      await db.transaction.create({
        data: {
          date: trip.date, type: CONTRACTOR_TRIP_TYPE, partyId: trip.partyId, activity: 'TRADE',
          credit: shares[i], expAmt: shares[i],
          freightInvoiceId: l.invoiceId, freightProductId: l.productId,
          contractorTripId: trip.id, contractorLoadId: load.id,
          note: `ناولون عربية ${trip.name}: ${l.label}`,
          ...(userIntId ? { createdById: userIntId } : {}),
        },
      });
    }
  }

  async addTrip(uid: string, dto: ContractorTripDto, userIntId?: number) {
    const p = await this.requireContractor(uid);
    const loads = await this.resolveLoads(dto.loads);
    const date = new Date(dto.date);
    const name = dto.name.trim();
    return this.prisma.$transaction(async (db) => {
      const trip = await db.contractorTrip.create({
        data: {
          partyId: p.id, date, name, amount: dto.amount ?? 0, note: dto.note?.trim() || null, createdById: userIntId ?? null,
          cartons: loads.reduce((s, l) => s + l.qty, 0),
        },
      });
      await this.writeLoads(db, trip, loads, userIntId);
      return { uid: trip.uid };
    });
  }

  /** التعديل بيعيد بناء الحمولة وحركاتها من جديد بالقيم الجديدة. */
  async updateTrip(tripUid: string, dto: UpdateContractorTripDto) {
    const trip = await this.prisma.contractorTrip.findUnique({ where: { uid: tripUid }, include: { loads: { include: { invoice: { select: { uid: true } }, product: { select: { uid: true } } } } } });
    if (!trip) throw new NotFoundException('النقلة غير موجودة');
    const source: ContractorLoadDto[] = dto.loads ?? trip.loads
      .filter((l) => l.invoice && l.product)
      .map((l) => ({ invoiceId: l.invoice!.uid, productId: l.product!.uid, qty: l.qty }));
    if (!source.length) throw new BadRequestException('حدد حمولة النقلة من فواتير الشراء');
    const loads = await this.resolveLoads(source, trip.id);
    const next = {
      date: dto.date ? new Date(dto.date) : trip.date,
      name: dto.name?.trim() ?? trip.name,
      amount: dto.amount ?? trip.amount,
      note: dto.note !== undefined ? dto.note.trim() || null : trip.note,
      cartons: loads.reduce((s, l) => s + l.qty, 0),
    };
    return this.prisma.$transaction(async (db) => {
      await db.contractorTrip.update({ where: { id: trip.id }, data: next });
      await db.transaction.deleteMany({ where: { contractorTripId: trip.id } });
      await db.contractorTripLoad.deleteMany({ where: { tripId: trip.id } });
      await this.writeLoads(db, { id: trip.id, partyId: trip.partyId, ...next }, loads, trip.createdById);
      return { uid: trip.uid };
    });
  }

  /** حذف النقلة بيحذف حمولتها وناولونها من حساب المقاول (Cascade)، فالكمية ترجع متاحة. */
  async removeTrip(tripUid: string) {
    const trip = await this.prisma.contractorTrip.findUnique({ where: { uid: tripUid } });
    if (!trip) throw new NotFoundException('النقلة غير موجودة');
    await this.prisma.contractorTrip.delete({ where: { id: trip.id } });
    return { ok: true };
  }

  async pay(uid: string, dto: PayContractorDto, userIntId?: number) {
    const p = await this.requireContractor(uid);
    const treasury = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId } });
    if (!treasury) throw new NotFoundException('الخزنة غير موجودة');
    if (treasury.currency !== 'EGP') throw new BadRequestException('الدفع للمقاول من خزنة بالجنيه فقط');
    const t = await this.prisma.transaction.create({
      data: {
        date: new Date(dto.date), type: CONTRACTOR_PAY_TYPE, partyId: p.id, activity: 'TRADE',
        debit: dto.amount, cashOut: dto.amount, treasuryId: treasury.id,
        note: dto.note?.trim() || `دفعة للمقاول ${p.name}`,
        ...(userIntId ? { createdById: userIntId } : {}),
      },
      select: { uid: true },
    });
    return t;
  }

  async removePayment(txUid: string) {
    const t = await this.prisma.transaction.findUnique({ where: { uid: txUid }, select: { id: true, type: true, invoiceId: true } });
    if (!t || t.type !== CONTRACTOR_PAY_TYPE) throw new NotFoundException('الدفعة غير موجودة');
    if (t.invoiceId) throw new BadRequestException('الدفعة مسجّلة من فاتورة. عدّلها أو احذفها من الفاتورة');
    await this.prisma.transaction.delete({ where: { id: t.id } });
    return { ok: true };
  }
}
