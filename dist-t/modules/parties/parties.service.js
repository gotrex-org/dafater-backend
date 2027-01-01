"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PartiesService = void 0;
const common_1 = require("@nestjs/common");
const balances_service_1 = require("../balances/balances.service");
const parties_repository_1 = require("./parties.repository");
const delete_mode_1 = require("../../common/delete-mode");
let PartiesService = class PartiesService {
    constructor(repo, balances) {
        this.repo = repo;
        this.balances = balances;
    }
    async findAll(q, role, includeHidden = false, user) {
        const excludeUids = user && !user.admin && user.ledgerPartyIds?.length ? user.ledgerPartyIds : undefined;
        const result = await this.repo.findAll(q, role, includeHidden, excludeUids);
        const byId = await this.balances.allPartyBalances();
        const lastById = await this.repo.lastActivityByParty();
        const rateById = await this.balances.avgExchangeRateByParty();
        result.data = await Promise.all(result.data.map(async (p) => {
            const partner = p.linkedParty ?? p.linkedFrom ?? null;
            const balance = partner
                ? await this.balances.partyBalanceMulti([p.id, partner.id])
                : (byId[p.id] ?? p.opening);
            const lastActivity = partner
                ? [lastById[p.id], lastById[partner.id]].filter(Boolean).sort((a, b) => a.getTime() - b.getTime()).pop() ?? null
                : (lastById[p.id] ?? null);
            const avgExchangeRate = rateById[p.id] || (partner ? rateById[partner.id] : 0) || 0;
            return { ...p, balance, lastActivity, avgExchangeRate };
        }));
        return result;
    }
    async findOne(id, user) {
        const party = await this.repo.findOneByUid(id);
        if (!party)
            throw new common_1.NotFoundException('Party not found');
        const partner = party.linkedParty ?? party.linkedFrom ?? null;
        if (user && !user.admin && user.ledgerPartyIds?.length) {
            const hidden = new Set(user.ledgerPartyIds);
            const uids = [party.uid, ...(partner ? [partner.uid] : [])];
            if (uids.some((u) => hidden.has(u)))
                throw new common_1.ForbiddenException('هذا الطرف مخفي عنك');
        }
        const balance = partner
            ? await this.balances.partyBalanceMulti([party.id, partner.id])
            : await this.balances.partyBalance(party.id);
        const rateById = await this.balances.avgExchangeRateByParty();
        const avgExchangeRate = rateById[party.id] || (partner ? rateById[partner.id] : 0) || 0;
        return { ...party, balance, avgExchangeRate, linkedParty: party.linkedParty ?? null, linkedFrom: party.linkedFrom ?? null };
    }
    async ledger(id, from, to, user) {
        const party = await this.findOne(id);
        const partner = party.linkedParty ?? party.linkedFrom ?? null;
        if (user && !user.admin && user.ledgerPartyIds?.length) {
            const hidden = new Set(user.ledgerPartyIds);
            const visibleUids = [party.uid, ...(partner ? [partner.uid] : [])];
            if (visibleUids.some((u) => hidden.has(u))) {
                throw new common_1.ForbiddenException('هذا الطرف مخفي عنك');
            }
        }
        const partyIds = partner ? [party.id, partner.id] : [party.id];
        const txns = await this.repo.ledgerTransactions(partyIds);
        const fromD = from ? new Date(from) : null;
        const toD = to ? new Date(to) : null;
        const totalOpening = partner
            ? (party.opening || 0) + (Number(partner.opening) || 0)
            : (party.opening || 0);
        let running = totalOpening;
        let periodOpening = totalOpening;
        const rows = [];
        const isUsd = party.currency === 'USD' || partner?.currency === 'USD';
        const fifo = isUsd ? await this.balances.usdFifo() : null;
        const lastRate = fifo
            ? Math.max(...partyIds.map((pid) => fifo.byParty.get(pid)?.lastRate ?? 0), 0)
            : 0;
        const openEgp = (p) => (Number(p?.opening) || 0) * (p?.currency === 'USD' ? (fifo?.byParty.get(p.id)?.openingRate ?? lastRate) : 1);
        let runningEgp = openEgp(party) + (partner ? openEgp(partner) : 0);
        let periodOpeningEgp = runningEgp;
        const egpOf = (t) => {
            const f = fifo?.byTx.get(t.id);
            if (!f) {
                const usdParty = t.partyId != null && fifo?.byParty.has(t.partyId);
                const net = (t.debit || 0) - (t.credit || 0);
                return { signed: usdParty ? net * lastRate : net, egp: usdParty ? null : Math.abs(net), unpricedUsd: 0, rate: 0 };
            }
            const signed = f.side === 'debit' ? f.egp : -(f.egp + f.unpricedUsd * lastRate);
            return { signed, egp: f.egp, unpricedUsd: f.unpricedUsd, rate: f.rate };
        };
        const docSeq = new Map();
        for (const t of txns) {
            const docKey = t.invoice?.uid ? `inv:${t.invoice.uid}` : t.deal?.uid ? `deal:${t.deal.uid}` : null;
            if (docKey && !docSeq.has(docKey))
                docSeq.set(docKey, docSeq.size + 1);
            const fx = fifo ? egpOf(t) : null;
            if (fromD && t.date < fromD) {
                running += (t.debit || 0) - (t.credit || 0);
                periodOpening = running;
                if (fx) {
                    runningEgp += fx.signed;
                    periodOpeningEgp = runningEgp;
                }
                continue;
            }
            running += (t.debit || 0) - (t.credit || 0);
            if (fx)
                runningEgp += fx.signed;
            if (toD && t.date > toD)
                continue;
            const isDocPayment = !!(t.invoice || t.deal) && ((t.cashIn || 0) > 0 || (t.cashOut || 0) > 0);
            const shipDoc = isDocPayment ? null : t.invoice ?? (t.party?.role === 'SUPPLIER' ? null : t.deal);
            const paymentNote = isDocPayment
                ? `${(t.cashIn || 0) > 0 ? 'توريد' : 'صرف'} دفعة ${t.invoice ? `لفاتورة رقم ${t.invoice.no}` : `لعملية بيع خارجي رقم ${t.deal.no}`}`
                : null;
            rows.push({
                id: t.uid,
                date: t.date,
                type: t.type,
                note: paymentNote ?? t.note,
                clientNote: t.clientNote ?? null,
                docNo: docKey ? docSeq.get(docKey) : null,
                debit: t.debit,
                credit: t.credit,
                balance: running,
                ...(fx ? { egp: fx.egp, egpBalance: runningEgp, usdUnpriced: fx.unpricedUsd, fxRate: fx.rate } : {}),
                partyRole: t.party?.role ?? null,
                partyName: t.party?.name ?? null,
                invoiceUid: t.invoice?.uid ?? null,
                dealUid: t.deal?.uid ?? null,
                returnUid: t.return?.uid ?? null,
                isReturnDoc: !!t.return && (t.type === 'مرتجع بيع' || t.type === 'مرتجع شراء'),
                manifestDate: shipDoc?.manifests?.[0]?.date ?? null,
                manifestNo: shipDoc?.manifests?.[0]?.no ?? null,
                manifestArrived: shipDoc?.manifests?.[0]?.driverTrips?.some((dt) => dt.arrivalDate != null) ?? false,
                invoiceCharges: shipDoc
                    ? shipDoc.charges.map((c) => ({ name: c.chargeType?.name ?? '', qty: c.qty ?? 1, price: c.price, amount: (c.qty ?? 1) * c.price }))
                    : null,
                shipped: !!shipDoc && shipDoc.charges.some((c) => /نا?ولون/.test(c.chargeType?.name ?? '')),
                invoiceItems: isDocPayment
                    ? null
                    : t.invoice
                        ? t.invoice.items.map((it) => ({ name: it.product?.name ?? '', qty: it.qty, price: it.price }))
                        : t.deal
                            ? t.deal.items.map((it) => ({
                                name: it.product?.name ?? '',
                                qty: it.qty,
                                price: t.party?.role === 'SUPPLIER' ? (it.buyPrice ?? it.price) : it.price,
                            }))
                            : t.return && (t.type === 'مرتجع بيع' || t.type === 'مرتجع شراء')
                                ? t.return.items.map((it) => ({ name: it.product?.name ?? '', qty: it.qty, price: it.price }))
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
    async clientLedger(id, from, to) {
        const { opening, balance, rows } = await this.ledger(id, from, to);
        const mapped = rows.map((r) => {
            const isReceipt = (r.credit || 0) > 0;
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
        const merged = [];
        const byDoc = new Map();
        for (const r of mapped) {
            const key = r.invoiceUid ? `inv:${r.invoiceUid}` : r.dealUid ? `deal:${r.dealUid}` : null;
            const first = key ? byDoc.get(key) : undefined;
            if (first) {
                first.debit = (first.debit || 0) + (r.debit || 0);
                first.credit = (first.credit || 0) + (r.credit || 0);
                continue;
            }
            if (key)
                byDoc.set(key, r);
            merged.push(r);
        }
        return { opening, balance, rows: merged };
    }
    async linkParty(id, dto) {
        const party = await this.repo.findOneByUid(id);
        if (!party)
            throw new common_1.NotFoundException('Party not found');
        if (party.linkedPartyId || party.linkedFrom) {
            throw new common_1.BadRequestException('هذا الطرف مرتبط بالفعل — افصله أولاً');
        }
        if (dto.linkedPartyUid === id)
            throw new common_1.BadRequestException('لا يمكن ربط الطرف بنفسه');
        const target = await this.repo.findRawByUid(dto.linkedPartyUid);
        const targetFull = await this.repo.findOneByUid(target.uid);
        if (targetFull?.linkedPartyId || targetFull?.linkedFrom) {
            throw new common_1.BadRequestException('الطرف المستهدف مرتبط بالفعل — افصله أولاً');
        }
        if ((party.currency ?? 'EGP') !== (targetFull?.currency ?? 'EGP')) {
            throw new common_1.BadRequestException('لا يمكن ربط حساب بالدولار بحساب بالجنيه');
        }
        return this.repo.setLink(id, target.id);
    }
    async unlinkParty(id) {
        const party = await this.repo.findOneByUid(id);
        if (!party)
            throw new common_1.NotFoundException('Party not found');
        const linkedFrom = party.linkedFrom;
        if (linkedFrom)
            return this.repo.clearLink(linkedFrom.uid);
        return this.repo.clearLink(id);
    }
    create(dto) { return this.repo.create(dto); }
    async update(id, dto) {
        if (dto.hidden === true) {
            const party = await this.repo.findRawByUid(id);
            const balance = await this.balances.partyBalance(party.id);
            if (Math.abs(balance) >= 0.005) {
                throw new common_1.BadRequestException(`لا يمكن أرشفة «${party.name}» لأن ${balance > 0 ? 'عليه' : 'له'} رصيد. سوِّ الرصيد أولاً`);
            }
        }
        const party = await this.repo.findRawByUid(id);
        if (dto.currency && dto.currency !== party.currency && (await this.repo.countRelated(party.id)) > 0) {
            throw new common_1.BadRequestException('لا يمكن تغيير عملة حساب عليه حركات. أنشئ حساباً جديداً بالعملة المطلوبة');
        }
        const updated = await this.repo.update(id, dto);
        const newName = dto.name?.trim();
        if (newName && newName !== party.name)
            await this.repo.renameReferences(party.name, newName);
        return updated;
    }
    getDirectSaleParty() { return this.repo.findOrCreateDirectSaleParty(); }
    async remove(id, mode) {
        const party = await this.repo.findRawByUid(id);
        const related = await this.repo.countRelated(party.id);
        if (related === 0)
            return this.repo.removeCascade(party.id);
        if (mode === 'archive') {
            const balance = await this.balances.partyBalance(party.id);
            if (Math.abs(balance) >= 0.005) {
                throw new common_1.BadRequestException(`لا يمكن أرشفة «${party.name}» لأن ${balance > 0 ? 'عليه' : 'له'} رصيد ${Math.abs(balance).toLocaleString('en-US', { maximumFractionDigits: 2 })} ${party.currency === 'USD' ? '$' : 'ج.م'}. سوِّ الرصيد أولاً`);
            }
            return this.repo.archive(party.id);
        }
        if (mode === 'cascade')
            return this.repo.removeCascade(party.id);
        throw new common_1.ConflictException((0, delete_mode_1.deleteConflict)(`«${party.name}»`, related, true));
    }
};
exports.PartiesService = PartiesService;
exports.PartiesService = PartiesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [parties_repository_1.PartiesRepository,
        balances_service_1.BalancesService])
], PartiesService);
//# sourceMappingURL=parties.service.js.map