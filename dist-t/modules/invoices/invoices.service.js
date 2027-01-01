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
exports.InvoicesService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const invoices_repository_1 = require("./invoices.repository");
const balances_service_1 = require("../balances/balances.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const manifest_trip_sync_1 = require("../../common/manifest-trip-sync");
const manifest_costs_1 = require("../../common/manifest-costs");
const discount_recompute_1 = require("../../common/discount-recompute");
function sameContent(a, b) {
    const num = (v) => Number(v) || 0;
    const str = (v) => (v ?? '').trim();
    const day = (v) => new Date(v).toISOString().slice(0, 10);
    const norm = (d) => JSON.stringify({
        date: day(d.date),
        partyId: d.partyId,
        warehouseId: d.warehouseId,
        paid: num(d.paid),
        discount: num(d.discount),
        treasuryId: num(d.paid) > 0 ? str(d.treasuryId) : '',
        note: str(d.note),
        items: d.items.map((it) => ({
            p: it.productId, q: num(it.qty), pr: num(it.price),
            f: num(it.freight), ft: num(it.freight) > 0 ? str(it.freightTreasuryId) : '', fn: num(it.freight) > 0 ? str(it.freightNote) : '',
            fc: num(it.freight) > 0 ? str(it.freightContractorId) : '', fp: num(it.freight) > 0 ? num(it.freightPaid) : 0,
            t: num(it.tea), tt: num(it.tea) > 0 ? str(it.teaTreasuryId) : '', tn: num(it.tea) > 0 ? str(it.teaNote) : '',
            cq: num(it.commissionQty), cp: num(it.commissionPrice),
            cpp: num(it.commissionQty) * num(it.commissionPrice) > 0 ? str(it.commissionPartyId) : '',
        })),
        charges: (d.charges ?? []).map((c) => ({
            c: c.chargeTypeId, q: c.qty ?? 1, pr: num(c.price), n: str(c.note), m: str(c.manifestId),
        })),
    });
    return norm(a) === norm(b);
}
let InvoicesService = class InvoicesService {
    constructor(repo, balances, prisma) {
        this.repo = repo;
        this.balances = balances;
        this.prisma = prisma;
    }
    async findAll(q, kind, partyId, archived = false) {
        const result = await this.repo.findAll(q, kind, partyId, archived);
        if (!result.data.some((inv) => inv.currency === 'USD'))
            return result;
        const { byInvoice } = await this.balances.usdFifo();
        return {
            ...result,
            data: result.data.map((inv) => inv.currency === 'USD' ? { ...inv, fifo: byInvoice.get(inv.id) ?? { usd: 0, egp: 0, pricedUsd: 0, unpricedUsd: 0, rate: 0 } } : inv),
        };
    }
    async setArchived(uid, archived) {
        const inv = await this.repo.findByUid(uid);
        if (!inv)
            throw new common_1.NotFoundException("Invoice not found");
        return this.repo.setHidden(uid, archived);
    }
    async findOne(id) {
        const inv = await this.repo.findOne(id);
        if (!inv)
            throw new common_1.NotFoundException('Invoice not found');
        if (inv.currency === 'USD') {
            const f = (await this.balances.usdFifo()).byInvoice.get(inv.id);
            return { ...inv, fifo: f ?? { usd: 0, egp: 0, pricedUsd: 0, unpricedUsd: 0, rate: 0 } };
        }
        return inv;
    }
    async sheet(id) {
        const data = await this.repo.sheet(id);
        if (!data)
            throw new common_1.NotFoundException('Invoice not found');
        return data;
    }
    async manifestTabs(id) {
        const inv = await this.repo.invoiceWithManifests(id);
        if (!inv)
            throw new common_1.NotFoundException('Invoice not found');
        const manifests = inv.manifests;
        const expenses = manifests.length || inv.partyId
            ? await this.repo.manifestExpenseCandidates(inv.id, inv.partyId, manifests.map((m) => m.id))
            : [];
        const priceByName = new Map();
        for (const it of inv.items) {
            const name = it.product?.name?.trim();
            if (name && !priceByName.has(name))
                priceByName.set(name, it.price);
        }
        const amountOf = (e) => e.cashOut || e.debit || e.expAmt || 0;
        const tabs = manifests.map((m, i) => {
            const from = i === 0 ? inv.date : manifests[i - 1].date;
            const isLast = i === manifests.length - 1;
            const to = m.closedAt ?? (isLast ? null : m.date);
            const rows = expenses.filter((e) => {
                if (e.manifestId != null)
                    return e.manifestId === m.id;
                if (e.date < from)
                    return false;
                return to === null || e.date <= to;
            });
            const items = m.items.map((it) => {
                const price = priceByName.get(it.name.trim()) ?? null;
                return { id: it.uid, name: it.name, qty: it.qty, price, total: price === null ? null : it.qty * price };
            });
            const status = m.driverTrips.length === 0
                ? 'none'
                : m.driverTrips.some((t) => t.arrivalDate != null) ? 'arrived' : 'pending';
            return {
                id: m.uid,
                no: m.no,
                date: m.date,
                clientName: m.clientName,
                vehicleNo: m.vehicleNo,
                vehicleLabel: m.vehicleLabel,
                trailerNo: m.trailerNo,
                driverName: m.driverName,
                driverNID: m.driverNID,
                driverPhone: m.driverPhone,
                status,
                note: m.note,
                closedAt: m.closedAt,
                closedBy: m.closedBy,
                from,
                to,
                items,
                itemsTotal: items.reduce((s, it) => s + (it.total ?? 0), 0),
                expenses: rows.map((e) => ({
                    id: e.uid,
                    date: e.date,
                    type: e.type,
                    note: e.note,
                    category: e.category?.name ?? null,
                    treasury: e.treasury?.name ?? null,
                    amount: amountOf(e),
                    pinned: e.manifestId != null,
                })),
                expensesTotal: rows.reduce((s, e) => s + amountOf(e), 0),
            };
        });
        return { currency: inv.currency, invoiceNo: inv.no, tabs };
    }
    async setManifestTabClosed(uid, closed, userName) {
        const m = await this.repo.manifestForTab(uid);
        if (!m)
            throw new common_1.NotFoundException('Manifest not found');
        if (!m.invoiceId)
            throw new common_1.BadRequestException('العربية دي مش مربوطة بفاتورة');
        if (closed && m.closedAt)
            throw new common_1.ConflictException('التاب مقفول بالفعل');
        if (!closed && !m.closedAt)
            throw new common_1.ConflictException('التاب مفتوح أصلاً');
        return this.repo.setManifestClosed(m.id, closed ? new Date() : null, closed ? (userName ?? null) : null);
    }
    async myInvoices(partyUid) {
        if (!partyUid)
            throw new common_1.ForbiddenException('No party linked to this account');
        return this.repo.clientInvoiceList(partyUid);
    }
    async myManifestTabs(partyUid, invoiceUid) {
        if (!partyUid)
            throw new common_1.ForbiddenException('No party linked to this account');
        if (!(await this.repo.invoiceBelongsToClient(partyUid, invoiceUid))) {
            throw new common_1.NotFoundException('Invoice not found');
        }
        const { currency, tabs } = await this.manifestTabs(invoiceUid);
        return {
            currency,
            tabs: tabs.map((t) => ({
                id: t.id,
                no: t.no,
                date: t.date,
                clientName: t.clientName,
                vehicleLabel: t.vehicleLabel,
                vehicleNo: t.vehicleNo,
                trailerNo: t.trailerNo,
                driverName: t.driverName,
                status: t.status,
                note: t.note,
                items: t.items,
                itemsTotal: t.itemsTotal,
                expenses: t.expenses.map((e) => ({
                    id: e.id, date: e.date, note: e.note, category: e.category, amount: e.amount,
                })),
                expensesTotal: t.expensesTotal,
            })),
        };
    }
    async myInvoice(partyUid, invoiceUid) {
        if (!partyUid)
            throw new common_1.ForbiddenException('No party linked to this account');
        const data = await this.repo.clientInvoice(partyUid, invoiceUid);
        if (!data)
            throw new common_1.NotFoundException('Invoice not found');
        return data;
    }
    assertTreasuryForExtras(dto) {
        if (dto.fake)
            return;
        const missingFreight = dto.items.some((it) => (it.freight ?? 0) > 0 && (!it.freightContractorId || (it.freightPaid ?? 0) > 0) && !it.freightTreasuryId && !dto.treasuryId);
        const missingTea = dto.items.some((it) => (it.tea ?? 0) > 0 && !it.teaTreasuryId && !dto.treasuryId);
        if (missingFreight || missingTea) {
            throw new common_1.BadRequestException('حددت ناولوناً أو شاياً. اختر الخزنة التي يخرج منها المبلغ');
        }
    }
    async create(dto, createdById) {
        this.assertTreasuryForExtras(dto);
        const { itemsTotal, chargesTotal, total } = this.totals(dto);
        const paid = dto.paid || 0;
        const discount = dto.discount && dto.discount > 0 ? Math.min(dto.discount, total) : 0;
        const isSale = dto.kind === client_1.InvoiceKind.SALE;
        const inv = await this.repo.create(dto, { itemsTotal, chargesTotal, paid, discount, isSale, createdById });
        if (inv) {
            await this.repo.syncLastPrices(await this.repo.productIdsOf(inv.uid));
            await (0, discount_recompute_1.recomputePercentDiscounts)(this.prisma, [inv.partyId]);
        }
        return inv;
    }
    validate(dto) {
        this.assertTreasuryForExtras(dto);
        this.totals(dto);
    }
    async update(id, dto, createdById) {
        this.assertTreasuryForExtras(dto);
        const { itemsTotal, chargesTotal, total } = this.totals(dto);
        const paid = dto.paid ?? 0;
        const discount = dto.discount && dto.discount > 0 ? Math.min(dto.discount, total) : 0;
        const before = await this.repo.productIdsOf(id);
        const prev = await this.repo.partyIdOf(id);
        const inv = await this.repo.update(id, dto, { itemsTotal, chargesTotal, paid, discount, createdById });
        await this.repo.syncLastPrices([...new Set([...before, ...(await this.repo.productIdsOf(id))])]);
        if (prev)
            await (0, discount_recompute_1.recomputePercentDiscounts)(this.prisma, [prev.partyId, ...(inv ? [inv.partyId] : [])]);
        if (prev && inv && inv.partyId !== prev.partyId) {
            await (0, manifest_trip_sync_1.propagateDocParty)(this.prisma, { invoiceId: prev.id }, prev.partyId, inv.partyId);
        }
        if (prev)
            await (0, manifest_costs_1.syncDocCosts)(this.prisma, { invoiceId: prev.id }, createdById);
        return inv;
    }
    async post(uid, createdById) {
        const inv = await this.repo.findOne(uid);
        if (!inv)
            throw new common_1.NotFoundException('Invoice not found');
        if (!inv.pending)
            throw new common_1.ConflictException('هذه الفاتورة مرحّلة بالفعل');
        return this.update(uid, { ...this.dtoFromInvoice(inv), pending: false }, createdById);
    }
    async isPostOnly(uid, dto) {
        if (dto.pending !== false || dto.fake)
            return false;
        const inv = await this.repo.findOne(uid);
        if (!inv || !inv.pending)
            return false;
        return sameContent(this.dtoFromInvoice(inv), dto);
    }
    dtoFromInvoice(inv) {
        return {
            date: inv.date.toISOString(),
            partyId: inv.party.uid,
            warehouseId: inv.warehouse.uid,
            items: inv.items.map((it) => ({
                productId: it.product.uid,
                qty: it.qty,
                price: it.price,
                freight: it.freight,
                freightTreasuryId: it.freightTreasury?.uid,
                freightNote: it.freightNote ?? undefined,
                freightContractorId: it.freightContractor?.uid,
                freightPaid: it.freightPaid,
                tea: it.tea,
                teaTreasuryId: it.teaTreasury?.uid,
                teaNote: it.teaNote ?? undefined,
                commissionQty: it.commissionQty,
                commissionPrice: it.commissionPrice,
                commissionPartyId: it.commissionParty?.uid,
            })),
            charges: inv.charges.map((c) => ({
                chargeTypeId: c.chargeType.uid,
                qty: c.qty,
                price: c.price,
                note: c.note ?? undefined,
                manifestId: c.manifest?.uid,
            })),
            paid: inv.paid,
            discount: inv.discount,
            fake: false,
            treasuryId: inv.treasury?.uid,
            note: inv.note ?? undefined,
        };
    }
    totals(dto) {
        if (!dto.items.length && !dto.charges?.length) {
            throw new common_1.BadRequestException('أضف صنفاً أو بند شحن واحداً على الأقل');
        }
        const itemsTotal = dto.items.reduce((s, it) => s + it.qty * it.price, 0);
        const chargesTotal = (dto.charges ?? []).reduce((s, c) => s + (c.qty ?? 1) * c.price, 0);
        return { itemsTotal, chargesTotal, total: itemsTotal + chargesTotal };
    }
    updateCommission(uid, dto) { return this.repo.updateCommission(uid, dto); }
    async remove(id, cascade) {
        const inv = await this.repo.findByUid(id);
        if (!inv)
            throw new common_1.NotFoundException('Invoice not found');
        await this.repo.assertRemovable(inv.id);
        if (!cascade) {
            const related = await this.repo.countRelatedTransactions(inv.id);
            if (related > 0) {
                throw new common_1.ConflictException(`يوجد ${related} حركة مالية مرتبطة بهذه الفاتورة — أكّد حذفها معها لحذف الفاتورة`);
            }
        }
        const owner = await this.repo.partyIdOf(id);
        const products = await this.repo.productIdsOf(id);
        const trucks = await this.prisma.manifest.findMany({ where: { invoiceId: inv.id }, select: { id: true } });
        const res = await this.repo.remove(id);
        for (const t of trucks)
            await (0, manifest_costs_1.syncManifestCosts)(this.prisma, t.id);
        await this.repo.syncLastPrices(products);
        if (owner)
            await (0, discount_recompute_1.recomputePercentDiscounts)(this.prisma, [owner.partyId]);
        return res;
    }
    peekNextNo(partyUid) { return this.repo.peekNextNo(partyUid); }
};
exports.InvoicesService = InvoicesService;
exports.InvoicesService = InvoicesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [invoices_repository_1.InvoicesRepository, balances_service_1.BalancesService, prisma_service_1.PrismaService])
], InvoicesService);
//# sourceMappingURL=invoices.service.js.map