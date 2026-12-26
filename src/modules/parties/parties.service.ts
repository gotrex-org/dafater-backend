import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PartyRole } from '@prisma/client';
import { BalancesService } from '../balances/balances.service';
import { CreatePartyDto, LinkPartyDto, UpdatePartyDto } from './dto/party.dto';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { PartiesRepository } from './parties.repository';
import { deleteConflict, type DeleteMode } from '../../common/delete-mode';

@Injectable()
export class PartiesService {
  constructor(
    private repo: PartiesRepository,
    private balances: BalancesService,
  ) {}

  async findAll(q: PaginationQueryDto, role?: PartyRole, includeHidden = false, user?: { admin?: boolean; ledgerPartyIds?: string[] }) {
    const excludeUids = user && !user.admin && user.ledgerPartyIds?.length ? user.ledgerPartyIds : undefined;
    const result = await this.repo.findAll(q, role, includeHidden, excludeUids);
    const byId = await this.balances.allPartyBalances();
    const lastById = await this.repo.lastActivityByParty();
    const rateById = await this.balances.avgExchangeRateByParty();
    // Linked client/supplier pairs share one statement (see ledger()/findOne()) — the
    // list's balance & last-activity columns must match that, not each side's own figure.
    result.data = await Promise.all(result.data.map(async (p: any) => {
      const partner = p.linkedParty ?? p.linkedFrom ?? null;
      const balance = partner
        ? await this.balances.partyBalanceMulti([p.id, partner.id])
        : (byId[p.id] ?? p.opening);
      const lastActivity = partner
        ? [lastById[p.id], lastById[partner.id]].filter(Boolean).sort((a, b) => a!.getTime() - b!.getTime()).pop() ?? null
        : (lastById[p.id] ?? null);
      // USD party's weighted-average rate — prefer its own, fall back to a linked partner's.
      const avgExchangeRate = rateById[p.id] || (partner ? rateById[partner.id] : 0) || 0;
      return { ...p, balance, lastActivity, avgExchangeRate };
    }));
    return result;
  }

  async findOne(id: string, user?: { admin?: boolean; ledgerPartyIds?: string[] }) {
    const party = await this.repo.findOneByUid(id);
    if (!party) throw new NotFoundException('Party not found');
    const partner = (party as any).linkedParty ?? (party as any).linkedFrom ?? null;
    // نفس قائمة الإخفاء بتاعة كشف الحساب — تُطبَّق كمان على القراءة المباشرة GET /parties/:id.
    if (user && !user.admin && user.ledgerPartyIds?.length) {
      const hidden = new Set(user.ledgerPartyIds);
      const uids = [(party as any).uid, ...(partner ? [(partner as any).uid] : [])];
      if (uids.some((u) => hidden.has(u))) throw new ForbiddenException('هذا الطرف مخفي عنك');
    }
    const balance = partner
      ? await this.balances.partyBalanceMulti([party.id, partner.id])
      : await this.balances.partyBalance(party.id);
    // Weighted-average EGP-per-USD rate for a USD party (0 if none) — so a deep-linked
    // ledger (opened by uid, not from the list) can still show the EGP equivalent.
    const rateById = await this.balances.avgExchangeRateByParty();
    const avgExchangeRate = rateById[party.id] || (partner ? rateById[partner.id] : 0) || 0;
    return { ...party, balance, avgExchangeRate, linkedParty: (party as any).linkedParty ?? null, linkedFrom: (party as any).linkedFrom ?? null };
  }

  async ledger(id: string, from?: string, to?: string, user?: { admin?: boolean; ledgerPartyIds?: string[] }) {
    const party = await this.findOne(id);
    const partner = (party as any).linkedParty ?? (party as any).linkedFrom ?? null;

    // ledgerPartyIds بقت "قائمة إخفاء" — الأطراف اللي فيها مايشوفهاش الموظف في كشف الحساب.
    if (user && !user.admin && user.ledgerPartyIds?.length) {
      const hidden = new Set(user.ledgerPartyIds);
      const visibleUids = [party.uid, ...(partner ? [(partner as any).uid] : [])];
      if (visibleUids.some((u) => hidden.has(u))) {
        throw new ForbiddenException('هذا الطرف مخفي عنك');
      }
    }

    const partyIds = partner ? [party.id, partner.id] : [party.id];
    const txns = await this.repo.ledgerTransactions(partyIds);

    const fromD = from ? new Date(from) : null;
    const toD = to ? new Date(to) : null;

    const totalOpening = partner
      ? (party.opening || 0) + (Number((partner as any).opening) || 0)
      : (party.opening || 0);

    let running = totalOpening;
    let periodOpening = totalOpening;
    const rows: any[] = [];

    // طرف دولاري: كل سطر بقيمته بالجنيه من دورة الدولار (FIFO على دفعات الوكيل)،
    // ورصيد جاري بالجنيه. غير المسعّر من الفاتورة يُقرَّب بآخر سعر في الرصيد فقط.
    const isUsd = (party as any).currency === 'USD' || (partner as any)?.currency === 'USD';
    const fifo = isUsd ? await this.balances.usdFifo() : null;
    const lastRate = fifo
      ? Math.max(...partyIds.map((pid) => fifo.byParty.get(pid)?.lastRate ?? 0), 0)
      : 0;
    const openEgp = (p: any) => (Number(p?.opening) || 0) * (p?.currency === 'USD' ? (fifo?.byParty.get(p.id)?.openingRate ?? lastRate) : 1);
    let runningEgp = openEgp(party) + (partner ? openEgp(partner) : 0);
    let periodOpeningEgp = runningEgp;
    const egpOf = (t: { id: number; partyId: number | null; debit: number; credit: number }) => {
      const f = fifo?.byTx.get(t.id);
      if (!f) {
        // طرف مرتبط بالجنيه: الحركة بالجنيه كما هي.
        const usdParty = t.partyId != null && fifo?.byParty.has(t.partyId);
        const net = (t.debit || 0) - (t.credit || 0);
        return { signed: usdParty ? net * lastRate : net, egp: usdParty ? null : Math.abs(net), unpricedUsd: 0, rate: 0 };
      }
      const signed = f.side === 'debit' ? f.egp : -(f.egp + f.unpricedUsd * lastRate);
      return { signed, egp: f.egp, unpricedUsd: f.unpricedUsd, rate: f.rate };
    };
    // ترقيم مستندات الطرف (فاتورة/بيع خارجي) ورا بعض من أول تاريخه — بيتحسب كمان على
    // الحركات اللي قبل الفترة عشان الرقم يفضل ثابت مهما اتغيّر فلتر التاريخ.
    const docSeq = new Map<string, number>();

    for (const t of txns) {
      const docKey = t.invoice?.uid ? `inv:${t.invoice.uid}` : t.deal?.uid ? `deal:${t.deal.uid}` : null;
      if (docKey && !docSeq.has(docKey)) docSeq.set(docKey, docSeq.size + 1);
      const fx = fifo ? egpOf(t as any) : null;
      if (fromD && t.date < fromD) {
        running += (t.debit || 0) - (t.credit || 0);
        periodOpening = running;
        if (fx) { runningEgp += fx.signed; periodOpeningEgp = runningEgp; }
        continue;
      }
      running += (t.debit || 0) - (t.credit || 0);
      if (fx) runningEgp += fx.signed;
      if (toD && t.date > toD) continue;
      // مستند الشحن (الكشف وبنود الشحن): الفاتورة، أو عملية البيع الخارجي في كشف العميل
      // بس — بنود الشحن على العميل، فمش بتظهر في كشف المورد.
      // الدفعة المسجلة مع الفاتورة (محصّل/مدفوع) سطر نقدية: بدون أصناف الفاتورة ولا بنودها،
      // وبيانها «توريد دفعة لفاتورة رقم …» أو «صرف دفعة لفاتورة رقم …».
      const isDocPayment = !!(t.invoice || t.deal) && ((t.cashIn || 0) > 0 || (t.cashOut || 0) > 0);
      const shipDoc: any = isDocPayment ? null : t.invoice ?? ((t as any).party?.role === 'SUPPLIER' ? null : t.deal);
      const paymentNote = isDocPayment
        ? `${(t.cashIn || 0) > 0 ? 'توريد' : 'صرف'} دفعة ${t.invoice ? `لفاتورة رقم ${t.invoice.no}` : `لعملية بيع خارجي رقم ${t.deal!.no}`}`
        : null;
      rows.push({
        id: t.uid,
        date: t.date,
        type: t.type,
        note: paymentNote ?? t.note,
        clientNote: (t as any).clientNote ?? null,
        docNo: docKey ? docSeq.get(docKey)! : null,
        debit: t.debit,
        credit: t.credit,
        balance: running,
        ...(fx ? { egp: fx.egp, egpBalance: runningEgp, usdUnpriced: fx.unpricedUsd, fxRate: fx.rate } : {}),
        partyRole: (t as any).party?.role ?? null,
        partyName: (t as any).party?.name ?? null,
        invoiceUid: t.invoice?.uid ?? null,
        dealUid: t.deal?.uid ?? null,
        // سطر المرتجع نفسه (مرتجع بيع/شراء) بأصنافه، وسطر الاسترداد النقدي بيفتح نفس المرتجع.
        returnUid: (t as any).return?.uid ?? null,
        isReturnDoc: !!(t as any).return && (t.type === 'مرتجع بيع' || t.type === 'مرتجع شراء'),
        manifestDate: shipDoc?.manifests?.[0]?.date ?? null,
        manifestNo: shipDoc?.manifests?.[0]?.no ?? null,
        manifestArrived: shipDoc?.manifests?.[0]?.driverTrips?.some((dt: any) => dt.arrivalDate != null) ?? false,
        // بنود الشحن على الفاتورة (نولون/تحميل…) — وجود بند ناولون معناه إن البضاعة
        // اتشحنت من عندنا مش من شركة شحن، والبورتال بيميّز اليوم ده.
        invoiceCharges: shipDoc
          ? shipDoc.charges.map((c: any) => ({ name: c.chargeType?.name ?? '', qty: c.qty ?? 1, price: c.price, amount: (c.qty ?? 1) * c.price }))
          : null,
        shipped: !!shipDoc && shipDoc.charges.some((c: any) => /نا?ولون/.test(c.chargeType?.name ?? '')),
        invoiceItems: isDocPayment
          ? null
          : t.invoice
          ? t.invoice.items.map((it: any) => ({ name: it.product?.name ?? '', qty: it.qty, price: it.price }))
          : t.deal
          // A deal has two prices per item: buy (from supplier) and sell (to client). Each
          // side's statement must show its own price — the supplier sees the buy price, not
          // the sell price (which would leak the margin and misstate what we owe them).
          ? t.deal.items.map((it: any) => ({
              name: it.product?.name ?? '',
              qty: it.qty,
              price: (t as any).party?.role === 'SUPPLIER' ? (it.buyPrice ?? it.price) : it.price,
            }))
          : (t as any).return && (t.type === 'مرتجع بيع' || t.type === 'مرتجع شراء')
          ? (t as any).return.items.map((it: any) => ({ name: it.product?.name ?? '', qty: it.qty, price: it.price }))
          : null,
      });
    }

    const closing = rows.length ? rows[rows.length - 1].balance : periodOpening;
    const closingEgp = rows.length ? rows[rows.length - 1].egpBalance : periodOpeningEgp;
    rows.reverse();
    return {
      party, linkedParty: partner, opening: periodOpening, rows, balance: closing,
      ...(fifo ? { openingEgp: periodOpeningEgp, balanceEgp: closingEgp, lastRate } : {}),
    };
  }

  // كشف حساب بوابة العميل: نفس أرقام الكشف الداخلي بس بصياغة العميل —
  //  • الفواتير مترقّمة ورا بعض (فاتورة ١، ٢، ٣…) من غير رقم داخلي ولا نوع المستند
  //    (فاتورة عادية أو بيع خارجي) — العميل مالوش دعوة بالفرق ده.
  //  • التحصيل بيظهر "استلام نقدية" من غير أي تفاصيل، إلا لو المدير كتب ملاحظة للعميل.
  //  • البيانات الداخلية (اسم/دور الطرف المرتبط، بيانات العربيات) مابتخرجش أصلاً من هنا.
  async clientLedger(id: string, from?: string, to?: string) {
    const { opening, balance, rows } = await this.ledger(id, from, to);
    const mapped = rows.map((r) => {
      const isReceipt = (r.credit || 0) > 0;
      // "محصّل مع فاتورة" مرتبط بفاتورة بس هو استلام نقدية — يتعامل كتحصيل مش كمستند.
      const isDoc = !!(r.invoiceUid || r.dealUid) && !isReceipt;
      return {
        id: r.id,
        date: r.date,
        type: isDoc ? 'فاتورة' : isReceipt ? 'استلام نقدية' : r.type,
        note: isDoc
          ? `فاتورة ${r.docNo}${r.clientNote ? ` — ${r.clientNote}` : ''}`
          : isReceipt
          ? (r.clientNote || 'استلام نقدية')
          : (r.clientNote || r.note || '—'),
        debit: r.debit,
        credit: r.credit,
        balance: r.balance,
        docNo: isDoc ? r.docNo : null,
        invoiceUid: isDoc ? r.invoiceUid : null,
        dealUid: isDoc ? r.dealUid : null,
        invoiceItems: isDoc ? r.invoiceItems : null,
        invoiceCharges: isDoc ? r.invoiceCharges : null,
        shipped: isDoc ? r.shipped : false,
      };
    });

    // الفاتورة اللي عليها بنود شحن بتتسجّل حركتين (رجل الأصناف ورجل الشحن) على نفس
    // الفاتورة. العميل يشوفها سطر واحد بمبلغها كله. الصفوف من الأحدث للأقدم، فأول ظهور
    // هو آخر رجل، ورصيده هو الرصيد بعد الفاتورة كلها.
    const merged: typeof mapped = [];
    const byDoc = new Map<string, (typeof mapped)[number]>();
    for (const r of mapped) {
      const key = r.invoiceUid ? `inv:${r.invoiceUid}` : r.dealUid ? `deal:${r.dealUid}` : null;
      const first = key ? byDoc.get(key) : undefined;
      if (first) {
        first.debit = (first.debit || 0) + (r.debit || 0);
        first.credit = (first.credit || 0) + (r.credit || 0);
        continue;
      }
      if (key) byDoc.set(key, r);
      merged.push(r);
    }

    return { opening, balance, rows: merged };
  }

  async linkParty(id: string, dto: LinkPartyDto) {
    const party = await this.repo.findOneByUid(id);
    if (!party) throw new NotFoundException('Party not found');
    if ((party as any).linkedPartyId || (party as any).linkedFrom) {
      throw new BadRequestException('هذا الطرف مرتبط بالفعل — افصله أولاً');
    }
    if (dto.linkedPartyUid === id) throw new BadRequestException('لا يمكن ربط الطرف بنفسه');
    const target = await this.repo.findRawByUid(dto.linkedPartyUid);
    const targetFull = await this.repo.findOneByUid(target.uid);
    if ((targetFull as any)?.linkedPartyId || (targetFull as any)?.linkedFrom) {
      throw new BadRequestException('الطرف المستهدف مرتبط بالفعل — افصله أولاً');
    }
    // الكشف المدمج بيجمع الرصيدين رقم على رقم — دولار على جنيه يطلع رقم غلط.
    if (((party as any).currency ?? 'EGP') !== ((targetFull as any)?.currency ?? 'EGP')) {
      throw new BadRequestException('لا يمكن ربط حساب بالدولار بحساب بالجنيه');
    }
    return this.repo.setLink(id, target.id);
  }

  async unlinkParty(id: string) {
    const party = await this.repo.findOneByUid(id);
    if (!party) throw new NotFoundException('Party not found');
    // If this party is the "linkedFrom" side (i.e. another party points TO it), clear that other party's link
    const linkedFrom = (party as any).linkedFrom as any;
    if (linkedFrom) return this.repo.clearLink(linkedFrom.uid);
    return this.repo.clearLink(id);
  }

  create(dto: CreatePartyDto) { return this.repo.create(dto); }
  async update(id: string, dto: UpdatePartyDto) {
    // الإخفاء من التعديل = أرشفة — نفس الشرط: مايتخفاش طرف عليه أو له رصيد.
    if ((dto as any).hidden === true) {
      const party = await this.repo.findRawByUid(id);
      const balance = await this.balances.partyBalance(party.id);
      if (Math.abs(balance) >= 0.005) {
        throw new BadRequestException(`لا يمكن أرشفة «${party.name}» لأن ${balance > 0 ? 'عليه' : 'له'} رصيد. سوِّ الرصيد أولاً`);
      }
    }
    const party = await this.repo.findRawByUid(id);
    // كل حركات الحساب مسجّلة بعملته: تغيير العملة بعد أول حركة يقلب معنى كل المبالغ.
    if ((dto as any).currency && (dto as any).currency !== party.currency && (await this.repo.countRelated(party.id)) > 0) {
      throw new BadRequestException('لا يمكن تغيير عملة حساب عليه حركات. أنشئ حساباً جديداً بالعملة المطلوبة');
    }
    const updated = await this.repo.update(id, dto);
    // كشف العربية ورحلة السائق والعمولة مربوطين باسم الحساب كنص: تغيير الاسم يتنقل لهم.
    const newName = (dto as any).name?.trim();
    if (newName && newName !== party.name) await this.repo.renameReferences(party.name, newName);
    return updated;
  }
  getDirectSaleParty() { return this.repo.findOrCreateDirectSaleParty(); }

  async remove(id: string, mode: DeleteMode) {
    const party = await this.repo.findRawByUid(id);
    const related = await this.repo.countRelated(party.id);

    // Nothing points at it — a real delete leaves nothing behind, so don't ask.
    if (related === 0) return this.repo.removeCascade(party.id);

    // "شيله وسيب المعاملات" — the ledger, invoices and deals stay exactly as they are
    // and keep reading the name through the relation; the party just leaves the lists.
    // الأرشيف بيخفي الاسم من القوايم — طرف عليه أو له فلوس لازم يفضل ظاهر لحد ما رصيده يتسوّى.
    if (mode === 'archive') {
      const balance = await this.balances.partyBalance(party.id);
      if (Math.abs(balance) >= 0.005) {
        throw new BadRequestException(
          `لا يمكن أرشفة «${party.name}» لأن ${balance > 0 ? 'عليه' : 'له'} رصيد ${Math.abs(balance).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${(party as any).currency === 'USD' ? '$' : 'ج.م'}. سوِّ الرصيد أولاً`,
        );
      }
      return this.repo.archive(party.id);
    }

    // Cascading a party is genuinely destructive: it takes its invoices, deals, requests
    // and its whole ledger with it. Always reachable, but never the default.
    if (mode === 'cascade') return this.repo.removeCascade(party.id);

    throw new ConflictException(deleteConflict(`«${party.name}»`, related, true));
  }
}
