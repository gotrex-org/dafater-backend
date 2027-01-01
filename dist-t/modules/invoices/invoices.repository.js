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
exports.InvoicesRepository = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const activity_1 = require("../../common/activity");
const currency_guard_1 = require("../../common/currency-guard");
const stock_1 = require("../../common/stock");
const invoice_dependents_1 = require("../../common/invoice-dependents");
const STOCK_LOCK = 7311;
const lockWarehouse = (tx, warehouseId) => tx.$executeRaw `SELECT pg_advisory_xact_lock(${STOCK_LOCK}::int, ${warehouseId}::int)`;
const INVOICE_INCLUDE = { items: { orderBy: { id: 'asc' }, include: { product: true, commissionParty: { select: { uid: true, name: true } }, freightTreasury: { select: { uid: true, name: true } }, freightContractor: { select: { uid: true, name: true } }, teaTreasury: { select: { uid: true, name: true } } } }, charges: { orderBy: { id: 'asc' }, include: { chargeType: { select: { uid: true, name: true } }, manifest: { select: { uid: true, no: true } } } }, party: true, warehouse: true, treasury: { select: { uid: true, name: true } } };
let InvoicesRepository = class InvoicesRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q, kind, partyId, archived = false) {
        const where = {};
        if (kind)
            where.kind = kind;
        where.hidden = archived;
        if (partyId)
            where.party = { uid: partyId };
        if (q.from || q.to)
            where.date = {
                gte: q.from ? new Date(q.from) : undefined,
                lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
            };
        return (0, pagination_1.paginateSearch)(this.prisma.invoice, q, {
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: INVOICE_INCLUDE,
        }, { no: true, party: { select: { name: true } } }, (r) => [r.no, r.party?.name]);
    }
    findOne(id) {
        return this.prisma.invoice.findUnique({ where: { uid: id }, include: INVOICE_INCLUDE });
    }
    async create(dto, computed) {
        const { paid, discount, isSale, createdById } = computed;
        const date = new Date(dto.date);
        const autoNo = !dto.no?.trim();
        const run = () => this.prisma.$transaction(async (tx) => {
            const [party, warehouse, treasury] = await Promise.all([
                tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true, currency: true } }),
                tx.warehouse.findUniqueOrThrow({ where: { uid: dto.warehouseId }, select: { id: true } }),
                dto.treasuryId
                    ? tx.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { id: true, currency: true } })
                    : Promise.resolve(null),
            ]);
            const pending = isSale && !dto.fake && !!dto.pending;
            const effective = !dto.fake && !pending;
            if (effective && isSale) {
                await lockWarehouse(tx, warehouse.id);
                await (0, stock_1.assertSaleStock)(tx, { kind: dto.kind, warehouseId: warehouse.id, items: dto.items });
            }
            const { create: itemsCreate, resolved: resolvedItems } = await this.buildItems(tx, dto.items);
            const { create: chargesCreate, names: chargeNames } = await this.buildCharges(tx, dto.charges);
            if (effective) {
                (0, currency_guard_1.assertCashTreasury)(paid, treasury);
                (0, currency_guard_1.assertLineCashTreasury)(resolvedItems, treasury);
            }
            if (effective && paid > 0 && treasury)
                (0, currency_guard_1.assertCashCurrency)(party.currency, treasury.currency);
            const no = dto.no?.trim() || (await this.nextNo(tx, party.id));
            const rate = null;
            const invoice = await tx.invoice.create({
                data: {
                    kind: dto.kind,
                    no,
                    date,
                    currency: party.currency,
                    exchangeRate: rate,
                    partyId: party.id,
                    warehouseId: warehouse.id,
                    paid,
                    discount,
                    fake: !!dto.fake,
                    pending,
                    treasuryId: treasury?.id ?? null,
                    note: dto.note,
                    commissionAmount: null,
                    commissionTo: null,
                    items: { create: itemsCreate },
                    charges: { create: chargesCreate },
                },
            });
            const txns = !effective ? [] : this.buildTxns(invoice.id, { ...computed, party, treasury, date, no, chargeNames, items: resolvedItems, exchangeRate: rate ?? 0 });
            if (txns.length)
                await tx.transaction.createMany({ data: txns });
            return tx.invoice.findUnique({ where: { id: invoice.id }, include: INVOICE_INCLUDE });
        });
        for (let attempt = 0;; attempt++) {
            try {
                return await run();
            }
            catch (e) {
                if (e?.code === 'P2002' && autoNo && attempt < 4)
                    continue;
                if (e?.code === 'P2002')
                    throw new common_1.ConflictException('رقم الفاتورة مستخدم بالفعل لهذا الطرف');
                throw e;
            }
        }
    }
    async update(id, dto, computed) {
        const { paid, discount } = computed;
        const date = new Date(dto.date);
        return this.prisma.$transaction(async (tx) => {
            const existing = await tx.invoice.findUniqueOrThrow({
                where: { uid: id },
                select: {
                    id: true, kind: true, no: true, commissionAmount: true, commissionTo: true, paid: true, treasuryId: true, partyId: true,
                    fake: true, pending: true, warehouseId: true, items: { select: { productId: true, qty: true, price: true } },
                },
            });
            const { id: invId, kind, no } = existing;
            const isSale = kind === client_1.InvoiceKind.SALE;
            const pending = isSale && !dto.fake && existing.pending && (dto.pending ?? true);
            const effective = !dto.fake && !pending;
            const [nextParty, nextWarehouse, nextProducts] = await Promise.all([
                tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true } }),
                tx.warehouse.findUniqueOrThrow({ where: { uid: dto.warehouseId }, select: { id: true } }),
                tx.product.findMany({ where: { uid: { in: dto.items.map((it) => it.productId) } }, select: { id: true, uid: true } }),
            ]);
            const pidOf = new Map(nextProducts.map((p) => [p.uid, p.id]));
            await (0, invoice_dependents_1.assertInvoiceDependents)(tx, { id: invId, kind, partyId: existing.partyId, warehouseId: existing.warehouseId, effective: !existing.fake && !existing.pending, items: existing.items }, {
                partyId: nextParty.id, warehouseId: nextWarehouse.id, effective,
                items: dto.items.filter((it) => pidOf.has(it.productId)).map((it) => ({ productId: pidOf.get(it.productId), qty: it.qty, price: it.price })),
            });
            const commissionPartyId = existing.commissionAmount
                ? (await tx.transaction.findFirst({
                    where: { invoiceId: invId, type: 'commission', credit: existing.commissionAmount, note: `عمولة فاتورة #${no}` },
                    orderBy: { id: 'desc' },
                    select: { partyId: true },
                }))?.partyId ?? null
                : null;
            await tx.transaction.deleteMany({ where: { invoiceId: invId } });
            const [party, warehouse, treasury] = await Promise.all([
                tx.party.findUniqueOrThrow({ where: { uid: dto.partyId }, select: { id: true, currency: true } }),
                tx.warehouse.findUniqueOrThrow({ where: { uid: dto.warehouseId }, select: { id: true } }),
                dto.treasuryId
                    ? tx.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { id: true, currency: true } })
                    : Promise.resolve(null),
            ]);
            if (effective && isSale) {
                await lockWarehouse(tx, warehouse.id);
                await (0, stock_1.assertSaleStock)(tx, {
                    kind,
                    warehouseId: warehouse.id,
                    items: dto.items,
                    invoiceId: invId,
                    previous: { warehouseId: existing.warehouseId, items: existing.items, effective: !existing.fake && !existing.pending },
                });
            }
            const { create: itemsCreate, resolved: resolvedItems } = await this.buildItems(tx, dto.items);
            const { create: chargesCreate, names: chargeNames } = await this.buildCharges(tx, dto.charges);
            const samePaid = existing.paid === paid && existing.treasuryId === (treasury?.id ?? null) && existing.partyId === party.id;
            if (effective) {
                if (!samePaid)
                    (0, currency_guard_1.assertCashTreasury)(paid, treasury);
                (0, currency_guard_1.assertLineCashTreasury)(resolvedItems, treasury);
            }
            if (effective && paid > 0 && treasury && !samePaid)
                (0, currency_guard_1.assertCashCurrency)(party.currency, treasury.currency);
            const rate = null;
            await tx.invoice.update({
                where: { id: invId },
                data: {
                    date,
                    currency: party.currency,
                    exchangeRate: rate,
                    partyId: party.id,
                    warehouseId: warehouse.id,
                    paid,
                    discount,
                    fake: !!dto.fake,
                    pending,
                    treasuryId: treasury?.id ?? null,
                    note: dto.note ?? null,
                    items: { deleteMany: {}, create: itemsCreate },
                    charges: { deleteMany: {}, create: chargesCreate },
                },
            });
            const txns = !effective ? [] : this.buildTxns(invId, { ...computed, party, treasury, date, no, isSale, chargeNames, items: resolvedItems, exchangeRate: rate ?? 0 });
            if (txns.length)
                await tx.transaction.createMany({ data: txns });
            if (effective && existing.commissionAmount && existing.commissionAmount > 0 && existing.commissionTo) {
                const cp = commissionPartyId
                    ? { id: commissionPartyId }
                    : await tx.party.findFirst({ where: { name: existing.commissionTo }, select: { id: true } });
                if (cp) {
                    await tx.transaction.create({
                        data: { date, type: 'commission', partyId: cp.id, credit: existing.commissionAmount, note: `عمولة فاتورة #${no}`, invoiceId: invId },
                    });
                }
            }
            return tx.invoice.findUnique({ where: { id: invId }, include: INVOICE_INCLUDE });
        });
    }
    async updateCommission(uid, dto) {
        const inv = await this.prisma.invoice.findUniqueOrThrow({ where: { uid }, select: { id: true, date: true, no: true } });
        return this.prisma.$transaction(async (tx) => {
            await tx.transaction.deleteMany({ where: { invoiceId: inv.id, type: 'commission' } });
            if (dto.commissionAmount && dto.commissionAmount > 0 && dto.commissionPartyId) {
                const cp = await tx.party.findUniqueOrThrow({ where: { uid: dto.commissionPartyId }, select: { id: true, name: true } });
                await tx.transaction.create({
                    data: { date: inv.date, type: 'commission', partyId: cp.id, credit: dto.commissionAmount, note: `عمولة فاتورة #${inv.no}`, invoiceId: inv.id },
                });
                await tx.invoice.update({ where: { id: inv.id }, data: { commissionAmount: dto.commissionAmount, commissionTo: cp.name } });
            }
            else {
                await tx.invoice.update({ where: { id: inv.id }, data: { commissionAmount: null, commissionTo: null } });
            }
        });
    }
    async sheet(uid) {
        const inv = await this.prisma.invoice.findUnique({
            where: { uid },
            select: {
                id: true, no: true, date: true, kind: true, createdAt: true, currency: true,
                party: {
                    select: {
                        id: true, opening: true,
                        linkedParty: { select: { id: true, opening: true } },
                        linkedFrom: { select: { id: true, opening: true } },
                    },
                },
            },
        });
        if (!inv)
            return null;
        const partner = inv.party.linkedParty ?? inv.party.linkedFrom ?? null;
        const partyIds = partner ? [inv.party.id, partner.id] : [inv.party.id];
        const opening = (inv.party.opening || 0) + (partner?.opening || 0);
        const txns = await this.prisma.transaction.findMany({
            where: { partyId: { in: partyIds } },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
            select: { uid: true, date: true, type: true, note: true, clientNote: true, debit: true, credit: true, cashIn: true, cashOut: true, invoiceId: true },
        });
        let start = txns.findIndex((t) => t.invoiceId === inv.id);
        if (start < 0) {
            start = txns.findIndex((t) => t.date > inv.date);
            if (start < 0)
                start = txns.length;
        }
        const nextInv = await this.prisma.invoice.findFirst({
            where: {
                partyId: { in: partyIds },
                OR: [{ date: { gt: inv.date } }, { date: inv.date, createdAt: { gt: inv.createdAt } }],
            },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
            select: { id: true, no: true, date: true },
        });
        let end = txns.length;
        if (nextInv) {
            let i = txns.findIndex((t, idx) => idx > start && t.invoiceId === nextInv.id);
            if (i < 0)
                i = txns.findIndex((t, idx) => idx > start && t.date >= nextInv.date);
            if (i >= 0)
                end = i;
        }
        let previousBalance = opening;
        for (let i = 0; i < start; i++)
            previousBalance += (txns[i].debit || 0) - (txns[i].credit || 0);
        let remaining = previousBalance;
        for (let i = start; i < end; i++)
            remaining += (txns[i].debit || 0) - (txns[i].credit || 0);
        const isSale = inv.kind === client_1.InvoiceKind.SALE;
        const win = txns.slice(start, end);
        const payments = win
            .filter((t) => ((isSale ? t.credit : t.debit) || 0) > 0 && ((t.cashIn || 0) > 0 || (t.cashOut || 0) > 0))
            .map((t) => ({
            id: t.uid,
            date: t.date,
            type: t.type,
            note: t.note ?? null,
            clientNote: t.clientNote ?? null,
            amount: (isSale ? t.credit : t.debit) || 0,
        }));
        const paymentsTotal = payments.reduce((s, p) => s + p.amount, 0);
        const cashTransfer = win
            .filter((t) => t.type === 'رسوم نقل')
            .reduce((s, t) => s + ((isSale ? t.debit : t.credit) || 0), 0);
        const expensesTotal = win
            .filter((t) => t.type.startsWith('مصروف'))
            .reduce((s, t) => s + ((isSale ? t.debit : t.credit) || 0), 0);
        return {
            previousBalance,
            remaining,
            cashTransfer,
            expensesTotal,
            payments,
            paymentsTotal,
            nextInvoiceNo: nextInv?.no ?? null,
            currency: inv.currency,
        };
    }
    async clientInvoice(partyUid, invoiceUid) {
        const party = await this.prisma.party.findUnique({
            where: { uid: partyUid },
            select: { id: true, linkedPartyId: true, linkedFrom: { select: { id: true } } },
        });
        if (!party)
            return null;
        const allowed = new Set([party.id]);
        if (party.linkedPartyId)
            allowed.add(party.linkedPartyId);
        if (party.linkedFrom)
            allowed.add(party.linkedFrom.id);
        const inv = await this.prisma.invoice.findUnique({
            where: { uid: invoiceUid },
            select: {
                partyId: true, date: true, discount: true, fake: true, pending: true, currency: true,
                items: { select: { qty: true, price: true, product: { select: { name: true } } } },
                charges: { orderBy: { id: 'asc' }, select: { qty: true, price: true, chargeType: { select: { name: true } } } },
            },
        });
        if (!inv || inv.fake || inv.pending || !allowed.has(inv.partyId))
            return null;
        const s = await this.sheet(invoiceUid);
        if (!s)
            return null;
        const discount = inv.discount || 0;
        const chargesTotal = inv.charges.reduce((sum, c) => sum + c.qty * c.price, 0);
        const itemsTotal = inv.items.reduce((sum, it) => sum + it.qty * it.price, 0) + chargesTotal - discount;
        return {
            date: inv.date,
            currency: inv.currency,
            items: inv.items.map((it) => ({ name: it.product.name, qty: it.qty, price: it.price })),
            charges: inv.charges.map((c) => ({ name: c.chargeType.name, qty: c.qty, price: c.price })),
            chargesTotal,
            itemsTotal,
            discount,
            previousBalance: s.previousBalance,
            cashTransfer: s.cashTransfer,
            expensesTotal: s.expensesTotal,
            payments: s.payments.map((p) => ({ id: p.id, date: p.date, amount: p.amount, note: p.clientNote || 'استلام نقدية' })),
            paymentsTotal: s.paymentsTotal,
            remaining: s.remaining,
        };
    }
    async allowedPartyIds(partyUid) {
        const party = await this.prisma.party.findUnique({
            where: { uid: partyUid },
            select: { id: true, linkedPartyId: true, linkedFrom: { select: { id: true } } },
        });
        if (!party)
            return null;
        const ids = new Set([party.id]);
        if (party.linkedPartyId)
            ids.add(party.linkedPartyId);
        if (party.linkedFrom)
            ids.add(party.linkedFrom.id);
        return [...ids];
    }
    async clientInvoiceList(partyUid) {
        const ids = await this.allowedPartyIds(partyUid);
        if (!ids)
            return [];
        return this.prisma.invoice.findMany({
            where: { partyId: { in: ids }, fake: false, pending: false, hidden: false },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
            select: { uid: true, no: true, date: true, currency: true },
        });
    }
    async invoiceBelongsToClient(partyUid, invoiceUid) {
        const ids = await this.allowedPartyIds(partyUid);
        if (!ids)
            return false;
        const inv = await this.prisma.invoice.findUnique({
            where: { uid: invoiceUid },
            select: { partyId: true, fake: true, pending: true },
        });
        return !!inv && !inv.fake && !inv.pending && ids.includes(inv.partyId);
    }
    setHidden(uid, hidden) {
        return this.prisma.invoice.update({ where: { uid }, data: { hidden }, select: { uid: true, no: true, hidden: true } });
    }
    findByUid(id) {
        return this.prisma.invoice.findUnique({ where: { uid: id }, select: { id: true } });
    }
    async assertRemovable(id) {
        const inv = await this.prisma.invoice.findUniqueOrThrow({
            where: { id },
            select: { id: true, kind: true, partyId: true, warehouseId: true, fake: true, pending: true, items: { select: { productId: true, qty: true, price: true } } },
        });
        await this.prisma.$transaction((tx) => (0, invoice_dependents_1.assertInvoiceDependents)(tx, { id: inv.id, kind: inv.kind, partyId: inv.partyId, warehouseId: inv.warehouseId, effective: !inv.fake && !inv.pending, items: inv.items }, null));
    }
    partyIdOf(uid) {
        return this.prisma.invoice.findUnique({ where: { uid }, select: { id: true, partyId: true } });
    }
    countRelatedTransactions(id) {
        return this.prisma.transaction.count({ where: { invoiceId: id } });
    }
    async productIdsOf(uid) {
        const items = await this.prisma.invoiceItem.findMany({ where: { invoice: { uid } }, select: { productId: true } });
        return [...new Set(items.map((i) => i.productId))];
    }
    async syncLastPrices(productIds) {
        for (const productId of productIds) {
            const last = (kind) => this.prisma.invoiceItem.findFirst({
                where: { productId, price: { gt: 0 }, invoice: { kind, fake: false, pending: false, currency: 'EGP' } },
                orderBy: [{ invoice: { date: 'desc' } }, { invoiceId: 'desc' }, { id: 'desc' }],
                select: { price: true },
            });
            const [buy, sell] = await Promise.all([last(client_1.InvoiceKind.PURCHASE), last(client_1.InvoiceKind.SALE)]);
            const data = { ...(buy ? { purchasePrice: buy.price } : {}), ...(sell ? { salePrice: sell.price } : {}) };
            if (Object.keys(data).length)
                await this.prisma.product.update({ where: { id: productId }, data });
        }
    }
    remove(id) {
        return this.prisma.invoice.delete({ where: { uid: id } });
    }
    async nextNo(tx, partyId) {
        const rows = await tx.invoice.findMany({ where: { partyId }, select: { no: true } });
        const max = rows.reduce((mx, r) => {
            const n = parseInt(r.no, 10);
            return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        return String(max + 1);
    }
    async peekNextNo(partyUid) {
        const party = await this.prisma.party.findUnique({ where: { uid: partyUid }, select: { id: true } });
        if (!party)
            return { no: '1' };
        const rows = await this.prisma.invoice.findMany({ where: { partyId: party.id }, select: { no: true } });
        const max = rows.reduce((mx, r) => {
            const n = parseInt(r.no, 10);
            return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        return { no: String(max + 1) };
    }
    async buildItems(tx, items) {
        const productUids = items.map((it) => it.productId);
        const commUids = [...new Set(items.map((it) => it.commissionPartyId).filter(Boolean))];
        const trUids = [...new Set(items.flatMap((it) => [it.freightTreasuryId, it.teaTreasuryId]).filter(Boolean))];
        const contractorUids = [...new Set(items.map((it) => it.freightContractorId).filter(Boolean))];
        const contractors = contractorUids.length
            ? await tx.party.findMany({ where: { uid: { in: contractorUids }, role: 'CONTRACTOR' }, select: { id: true, uid: true } })
            : [];
        const kById = new Map(contractors.map((p) => [p.uid, p.id]));
        const [products, commParties, treasuries] = await Promise.all([
            tx.product.findMany({ where: { uid: { in: productUids } }, select: { id: true, uid: true } }),
            commUids.length
                ? tx.party.findMany({ where: { uid: { in: commUids } }, select: { id: true, uid: true } })
                : Promise.resolve([]),
            trUids.length
                ? tx.treasuryAccount.findMany({ where: { uid: { in: trUids } }, select: { id: true, uid: true } })
                : Promise.resolve([]),
        ]);
        const pById = new Map(products.map((p) => [p.uid, p.id]));
        const cById = new Map(commParties.map((p) => [p.uid, p.id]));
        const tById = new Map(treasuries.map((t) => [t.uid, t.id]));
        const create = [];
        const resolved = [];
        for (const it of items) {
            const freightContractorId = it.freightContractorId ? (kById.get(it.freightContractorId) ?? null) : null;
            if (it.freightContractorId && !freightContractorId)
                throw new common_1.BadRequestException('المقاول غير موجود');
            const freightPaid = freightContractorId ? Math.min(Math.max(it.freightPaid ?? 0, 0), it.freight ?? 0) : 0;
            const commQty = it.commissionQty ?? 0;
            const commPrice = it.commissionPrice ?? 0;
            const commission = commQty * commPrice;
            const commissionPartyId = it.commissionPartyId ? (cById.get(it.commissionPartyId) ?? null) : null;
            const freight = it.freight ?? 0;
            const tea = it.tea ?? 0;
            const freightTreasuryId = it.freightTreasuryId ? (tById.get(it.freightTreasuryId) ?? null) : null;
            const teaTreasuryId = it.teaTreasuryId ? (tById.get(it.teaTreasuryId) ?? null) : null;
            const freightNote = it.freightNote?.trim() || null;
            const teaNote = it.teaNote?.trim() || null;
            create.push({
                product: { connect: { id: pById.get(it.productId) } },
                qty: it.qty, price: it.price,
                freight, tea, commission, commissionQty: commQty, commissionPrice: commPrice,
                freightNote, teaNote,
                ...(commissionPartyId ? { commissionParty: { connect: { id: commissionPartyId } } } : {}),
                ...(freightTreasuryId ? { freightTreasury: { connect: { id: freightTreasuryId } } } : {}),
                ...(freightContractorId ? { freightContractor: { connect: { id: freightContractorId } } } : {}),
                freightPaid,
                ...(teaTreasuryId ? { teaTreasury: { connect: { id: teaTreasuryId } } } : {}),
            });
            resolved.push({ freight, tea, commission, commissionPartyId, freightTreasuryId, freightNote, teaTreasuryId, teaNote, freightContractorId, freightPaid });
        }
        return { create, resolved };
    }
    async buildCharges(tx, charges) {
        const list = (charges ?? []).filter((c) => c.chargeTypeId && (c.qty ?? 1) * c.price !== 0);
        if (!list.length)
            return { create: [], names: [] };
        const typeUids = [...new Set(list.map((c) => c.chargeTypeId))];
        const manUids = [...new Set(list.map((c) => c.manifestId).filter(Boolean))];
        const [types, manifests] = await Promise.all([
            tx.chargeType.findMany({ where: { uid: { in: typeUids } }, select: { id: true, uid: true, name: true } }),
            manUids.length
                ? tx.manifest.findMany({ where: { uid: { in: manUids } }, select: { id: true, uid: true } })
                : Promise.resolve([]),
        ]);
        const tByUid = new Map(types.map((t) => [t.uid, t]));
        const mByUid = new Map(manifests.map((m) => [m.uid, m.id]));
        const create = [];
        const names = [];
        for (const c of list) {
            const t = tByUid.get(c.chargeTypeId);
            if (!t)
                throw new common_1.NotFoundException('بند الشحن غير موجود');
            const manifestId = c.manifestId ? mByUid.get(c.manifestId) : undefined;
            create.push({
                chargeType: { connect: { id: t.id } },
                qty: c.qty ?? 1,
                price: c.price,
                note: c.note?.trim() || null,
                ...(manifestId ? { manifest: { connect: { id: manifestId } } } : {}),
            });
            if (!names.includes(t.name))
                names.push(t.name);
        }
        return { create, names };
    }
    buildTxns(invoiceId, p) {
        const { party, treasury, date, no, itemsTotal, chargesTotal, paid, discount, isSale, chargeNames, items, createdById, exchangeRate } = p;
        const disc = discount || 0;
        const tradeDisc = Math.min(disc, itemsTotal);
        const tradeNet = itemsTotal - tradeDisc;
        const shipNet = chargesTotal - (disc - tradeDisc);
        const discNote = disc > 0 ? ` (بعد خصم ${disc})` : '';
        const txns = [];
        const usd = exchangeRate && exchangeRate > 0 ? { exchangeRate } : {};
        const writeTrade = tradeNet !== 0 || chargesTotal === 0;
        const writeShip = chargesTotal !== 0;
        const shipNote = `بنود شحن فاتورة ${isSale ? 'بيع' : 'شراء'} #${no}${chargeNames.length ? ` (${chargeNames.join('، ')})` : ''}`;
        if (isSale) {
            if (writeTrade)
                txns.push({ date, type: 'فاتورة بيع', partyId: party.id, debit: tradeNet, note: `فاتورة بيع #${no}${discNote}`, invoiceId, activity: 'TRADE', ...usd });
            if (writeShip)
                txns.push({ date, type: activity_1.INVOICE_CHARGES_TX_TYPE, partyId: party.id, debit: shipNet, note: shipNote, invoiceId, activity: 'SHIPPING', ...usd });
            if (paid > 0)
                txns.push({ date, type: 'تحصيل', partyId: party.id, treasuryId: treasury?.id ?? null, credit: paid, cashIn: paid, note: `محصّل مع فاتورة #${no}`, invoiceId });
        }
        else {
            if (writeTrade)
                txns.push({ date, type: 'فاتورة شراء', partyId: party.id, credit: tradeNet, note: `فاتورة شراء #${no}${discNote}`, invoiceId, activity: 'TRADE', ...usd });
            if (writeShip)
                txns.push({ date, type: activity_1.INVOICE_CHARGES_TX_TYPE, partyId: party.id, credit: shipNet, note: shipNote, invoiceId, activity: 'SHIPPING', ...usd });
            if (paid > 0)
                txns.push({ date, type: 'دفعة لمورد', partyId: party.id, treasuryId: treasury?.id ?? null, debit: paid, cashOut: paid, note: `مدفوع مع فاتورة #${no}`, invoiceId });
        }
        for (const it of items) {
            const fTr = it.freightTreasuryId ?? treasury?.id ?? null;
            if ((it.freight || 0) > 0 && it.freightContractorId) {
                const note = it.freightNote || `ناولون داخلي فاتورة #${no}`;
                txns.push({ date, type: activity_1.INVOICE_CONTRACTOR_FREIGHT_TYPE, partyId: it.freightContractorId, credit: it.freight, note, invoiceId });
                if ((it.freightPaid || 0) > 0 && fTr) {
                    txns.push({ date, type: 'سداد مقاول', partyId: it.freightContractorId, treasuryId: fTr, debit: it.freightPaid, cashOut: it.freightPaid, note: `مدفوع مع فاتورة #${no}`, invoiceId });
                }
            }
            else if ((it.freight || 0) > 0 && fTr) {
                txns.push({ date, type: 'ناولون', treasuryId: fTr, cashOut: it.freight, note: it.freightNote || `ناولون داخلي فاتورة #${no}`, invoiceId });
            }
            const tTr = it.teaTreasuryId ?? treasury?.id ?? null;
            if ((it.tea || 0) > 0 && tTr) {
                txns.push({ date, type: 'شاي', treasuryId: tTr, cashOut: it.tea, note: it.teaNote || `شاي فاتورة #${no}`, invoiceId });
            }
        }
        for (const it of items) {
            if ((it.commission || 0) > 0 && it.commissionPartyId) {
                txns.push({ date, type: 'commission', partyId: it.commissionPartyId, credit: it.commission, note: `عمولة فاتورة #${no}`, invoiceId });
            }
        }
        return txns.map((t) => ({ ...t, ...(createdById ? { createdById } : {}), ...(exchangeRate ? { exchangeRate } : {}) }));
    }
    invoiceWithManifests(uid) {
        return this.prisma.invoice.findUnique({
            where: { uid },
            select: {
                id: true, uid: true, no: true, date: true, currency: true, partyId: true,
                items: { select: { qty: true, price: true, product: { select: { name: true } } } },
                manifests: {
                    orderBy: [{ date: 'asc' }, { id: 'asc' }],
                    select: {
                        id: true, uid: true, no: true, date: true, clientName: true,
                        vehicleNo: true, vehicleLabel: true, trailerNo: true,
                        driverName: true, driverNID: true, driverPhone: true,
                        note: true, closedAt: true, closedBy: true,
                        items: { select: { uid: true, name: true, qty: true } },
                        driverTrips: { select: { arrivalDate: true } },
                    },
                },
            },
        });
    }
    manifestExpenseCandidates(invoiceId, partyId, manifestIds) {
        return this.prisma.transaction.findMany({
            where: {
                type: { startsWith: 'مصروف' },
                OR: [
                    ...(manifestIds.length ? [{ manifestId: { in: manifestIds } }] : []),
                    { manifestId: null, OR: [{ invoiceId }, { partyId }] },
                ],
            },
            orderBy: [{ date: 'asc' }, { id: 'asc' }],
            select: {
                uid: true, date: true, type: true, note: true, manifestId: true,
                debit: true, cashOut: true, expAmt: true,
                category: { select: { uid: true, name: true } },
                treasury: { select: { uid: true, name: true } },
            },
        });
    }
    manifestForTab(uid) {
        return this.prisma.manifest.findUnique({
            where: { uid },
            select: { id: true, uid: true, no: true, closedAt: true, closedBy: true, invoiceId: true },
        });
    }
    setManifestClosed(id, closedAt, closedBy) {
        return this.prisma.manifest.update({ where: { id }, data: { closedAt, closedBy } });
    }
};
exports.InvoicesRepository = InvoicesRepository;
exports.InvoicesRepository = InvoicesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], InvoicesRepository);
//# sourceMappingURL=invoices.repository.js.map