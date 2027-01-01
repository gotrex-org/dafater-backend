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
exports.DealsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const activity_1 = require("../../common/activity");
const currency_guard_1 = require("../../common/currency-guard");
const invoice_dependents_1 = require("../../common/invoice-dependents");
const DEAL_INCLUDE = {
    client: true, supplier: true, treasury: true,
    items: { orderBy: { id: 'asc' }, include: { product: true, commissionParty: { select: { uid: true, name: true } }, freightTreasury: { select: { uid: true, name: true } }, teaTreasury: { select: { uid: true, name: true } } } },
    charges: { orderBy: { id: 'asc' }, include: { chargeType: { select: { uid: true, name: true } }, manifest: { select: { uid: true, no: true } } } },
    manifests: { select: { uid: true, no: true, date: true, vehicleNo: true, driverName: true }, orderBy: { date: 'asc' } },
    driverTrip: { select: { uid: true, driverName: true, departureDate: true } },
};
let DealsRepository = class DealsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q) {
        const where = {};
        if (q.from || q.to)
            where.date = {
                gte: q.from ? new Date(q.from) : undefined,
                lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
            };
        return (0, pagination_1.paginateSearch)(this.prisma.deal, q, { where, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], include: DEAL_INCLUDE }, { no: true, client: { select: { name: true } }, supplier: { select: { name: true } } }, (r) => [r.no, r.client?.name, r.supplier?.name]);
    }
    findOne(uid) {
        return this.prisma.deal.findUniqueOrThrow({ where: { uid }, include: DEAL_INCLUDE });
    }
    async create(dto, createdById) {
        const autoNo = !dto.no?.trim();
        const run = () => this.prisma.$transaction(async (tx) => {
            const { client, supplier, treasury, commissionParty, no } = await this.resolve(tx, dto, null);
            const { create: itemsCreate, resolved: resolvedItems } = await this.buildDealItems(tx, dto.items);
            const { create: chargesCreate, names: chargeNames } = await this.buildCharges(tx, dto.charges);
            const { date, paidIn, paidOut, nawlon, sellTotal, buyTotal, chargesTotal, exchangeRate } = this.amounts(dto);
            (0, currency_guard_1.assertCashTreasury)(paidIn + paidOut, treasury);
            (0, currency_guard_1.assertLineCashTreasury)(resolvedItems, treasury);
            if (treasury && paidIn > 0)
                (0, currency_guard_1.assertCashCurrency)(client.currency, treasury.currency);
            if (treasury && paidOut > 0)
                (0, currency_guard_1.assertCashCurrency)(supplier.currency, treasury.currency);
            const deal = await tx.deal.create({
                data: {
                    no, date, clientId: client.id, supplierId: supplier.id,
                    paidIn, paidOut, nawlon, treasuryId: treasury?.id ?? null, note: dto.note, exchangeRate,
                    items: { create: itemsCreate },
                    charges: { create: chargesCreate },
                },
            });
            await tx.transaction.createMany({ data: this.txns(deal.id, { client, supplier, treasury, commissionParty, date, no, sellTotal, buyTotal, chargesTotal, chargeNames, exchangeRate, paidIn, paidOut, nawlon, dto, items: resolvedItems, createdById }) });
            return tx.deal.findUnique({ where: { id: deal.id }, include: DEAL_INCLUDE });
        });
        for (let attempt = 0;; attempt++) {
            try {
                return await run();
            }
            catch (e) {
                if (e?.code === 'P2002' && autoNo && attempt < 4)
                    continue;
                if (e?.code === 'P2002')
                    throw new common_1.ConflictException('رقم العملية مستخدم بالفعل لهذا العميل');
                throw e;
            }
        }
    }
    async update(uid, dto, createdById) {
        const existing = await this.prisma.deal.findUniqueOrThrow({ where: { uid }, select: { id: true, no: true, paidIn: true, paidOut: true, treasuryId: true, clientId: true, supplierId: true } });
        const dealId = existing.id;
        return this.prisma.$transaction(async (tx) => {
            const { client, supplier, treasury, commissionParty, no } = await this.resolve(tx, dto, existing.no);
            const nextProducts = await tx.product.findMany({ where: { uid: { in: dto.items.map((it) => it.productId) } }, select: { id: true, uid: true } });
            const pidOf = new Map(nextProducts.map((p) => [p.uid, p.id]));
            await (0, invoice_dependents_1.assertDealDependents)(tx, dealId, dto.items.filter((it) => pidOf.has(it.productId)).map((it) => ({ productId: pidOf.get(it.productId), qty: it.qty, buyPrice: it.buyPrice || 0 })));
            const { create: itemsCreate, resolved: resolvedItems } = await this.buildDealItems(tx, dto.items);
            const { create: chargesCreate, names: chargeNames } = await this.buildCharges(tx, dto.charges);
            const { date, paidIn, paidOut, nawlon, sellTotal, buyTotal, chargesTotal, exchangeRate } = this.amounts(dto);
            const sameTreasury = existing.treasuryId === (treasury?.id ?? null);
            const samePaid = sameTreasury && existing.paidIn === paidIn && existing.paidOut === paidOut;
            if (!samePaid)
                (0, currency_guard_1.assertCashTreasury)(paidIn + paidOut, treasury);
            (0, currency_guard_1.assertLineCashTreasury)(resolvedItems, treasury);
            if (treasury && paidIn > 0 && !(sameTreasury && existing.paidIn === paidIn && existing.clientId === client.id))
                (0, currency_guard_1.assertCashCurrency)(client.currency, treasury.currency);
            if (treasury && paidOut > 0 && !(sameTreasury && existing.paidOut === paidOut && existing.supplierId === supplier.id))
                (0, currency_guard_1.assertCashCurrency)(supplier.currency, treasury.currency);
            const prevComm = await tx.transaction.findFirst({
                where: { dealId, type: 'commission', note: { startsWith: 'commission صفقة' } },
                select: { partyId: true, credit: true },
            });
            await tx.transaction.deleteMany({ where: { dealId } });
            await tx.dealItem.deleteMany({ where: { dealId } });
            await tx.deal.update({
                where: { id: dealId },
                data: {
                    no, date, clientId: client.id, supplierId: supplier.id,
                    paidIn, paidOut, nawlon, treasuryId: treasury?.id ?? null, note: dto.note, exchangeRate,
                    items: { create: itemsCreate },
                    charges: { deleteMany: {}, create: chargesCreate },
                },
            });
            await tx.transaction.createMany({ data: this.txns(dealId, { client, supplier, treasury, commissionParty, date, no, sellTotal, buyTotal, chargesTotal, chargeNames, exchangeRate, paidIn, paidOut, nawlon, dto, items: resolvedItems, createdById }) });
            if (prevComm?.partyId && prevComm.credit && !(dto.commissionAmount && dto.commissionAmount > 0)) {
                await tx.transaction.create({ data: { date, type: 'commission', partyId: prevComm.partyId, credit: prevComm.credit, note: `commission صفقة #${no}`, dealId } });
            }
            return tx.deal.findUnique({ where: { id: dealId }, include: DEAL_INCLUDE });
        });
    }
    async updateCommission(uid, dto) {
        const deal = await this.prisma.deal.findUniqueOrThrow({ where: { uid }, select: { id: true, date: true, no: true } });
        return this.prisma.$transaction(async (tx) => {
            await tx.transaction.deleteMany({ where: { dealId: deal.id, type: 'commission' } });
            if (dto.commissionAmount && dto.commissionAmount > 0 && dto.commissionPartyId) {
                const cp = await tx.party.findUniqueOrThrow({ where: { uid: dto.commissionPartyId }, select: { id: true } });
                await tx.transaction.create({
                    data: { date: deal.date, type: 'commission', partyId: cp.id, credit: dto.commissionAmount, note: `commission صفقة #${deal.no}`, dealId: deal.id },
                });
            }
        });
    }
    async remove(id) {
        const deal = await this.prisma.deal.findUniqueOrThrow({ where: { uid: id }, select: { id: true } });
        await this.prisma.$transaction((tx) => (0, invoice_dependents_1.assertDealDependents)(tx, deal.id, null));
        return this.prisma.deal.delete({ where: { uid: id } });
    }
    clientIdOf(uid) {
        return this.prisma.deal.findUnique({ where: { uid }, select: { id: true, clientId: true } });
    }
    async peekNextNo(clientUid) {
        const client = await this.prisma.party.findUnique({ where: { uid: clientUid }, select: { id: true } });
        if (!client)
            return { no: '1' };
        const rows = await this.prisma.deal.findMany({ where: { clientId: client.id }, select: { no: true } });
        const max = rows.reduce((mx, r) => {
            const n = parseInt(r.no, 10);
            return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        return { no: String(max + 1) };
    }
    async resolve(tx, dto, fallbackNo) {
        if (!dto.items.length && !(dto.charges ?? []).some((c) => (c.qty ?? 1) * c.price !== 0)) {
            throw new common_1.BadRequestException('أضف صنفاً أو بند شحن واحداً على الأقل');
        }
        const [client, supplier, treasury] = await Promise.all([
            tx.party.findUniqueOrThrow({ where: { uid: dto.clientId }, select: { id: true, currency: true } }),
            tx.party.findUniqueOrThrow({ where: { uid: dto.supplierId }, select: { id: true, currency: true } }),
            dto.treasuryId
                ? tx.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { id: true, currency: true } })
                : Promise.resolve(null),
        ]);
        const commissionParty = dto.commissionPartyId
            ? await tx.party.findUniqueOrThrow({ where: { uid: dto.commissionPartyId }, select: { id: true } })
            : null;
        const products = await tx.product.findMany({
            where: { uid: { in: dto.items.map((it) => it.productId) } },
            select: { id: true, uid: true },
        });
        const productIdByUid = new Map(products.map((p) => [p.uid, p.id]));
        const no = dto.no?.trim() || fallbackNo || (await this.nextNo(tx, client.id));
        return { client, supplier, treasury, commissionParty, productIdByUid, no };
    }
    async buildDealItems(tx, items) {
        const productUids = items.map((it) => it.productId);
        const commUids = [...new Set(items.map((it) => it.commissionPartyId).filter(Boolean))];
        const trUids = [...new Set(items.flatMap((it) => [it.freightTreasuryId, it.teaTreasuryId]).filter(Boolean))];
        const [products, commParties, treasuries] = await Promise.all([
            tx.product.findMany({ where: { uid: { in: productUids } }, select: { id: true, uid: true } }),
            commUids.length ? tx.party.findMany({ where: { uid: { in: commUids } }, select: { id: true, uid: true } }) : Promise.resolve([]),
            trUids.length ? tx.treasuryAccount.findMany({ where: { uid: { in: trUids } }, select: { id: true, uid: true } }) : Promise.resolve([]),
        ]);
        const pById = new Map(products.map((p) => [p.uid, p.id]));
        const cById = new Map(commParties.map((p) => [p.uid, p.id]));
        const tById = new Map(treasuries.map((t) => [t.uid, t.id]));
        const create = [];
        const resolved = [];
        for (const it of items) {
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
                qty: it.qty, price: it.price, buyPrice: it.buyPrice || 0,
                freight, tea, commission, commissionQty: commQty, commissionPrice: commPrice, freightNote, teaNote,
                ...(commissionPartyId ? { commissionParty: { connect: { id: commissionPartyId } } } : {}),
                ...(freightTreasuryId ? { freightTreasury: { connect: { id: freightTreasuryId } } } : {}),
                ...(teaTreasuryId ? { teaTreasury: { connect: { id: teaTreasuryId } } } : {}),
            });
            resolved.push({ freight, tea, commission, commissionPartyId, freightTreasuryId, freightNote, teaTreasuryId, teaNote });
        }
        return { create, resolved };
    }
    amounts(dto) {
        const chargesTotal = (dto.charges ?? []).reduce((s, c) => s + (c.qty ?? 1) * c.price, 0);
        return {
            date: new Date(dto.date), paidIn: dto.paidIn || 0, paidOut: dto.paidOut || 0, nawlon: dto.nawlon || 0,
            sellTotal: dto.items.reduce((s, it) => s + it.qty * it.price, 0),
            buyTotal: dto.items.reduce((s, it) => s + it.qty * (it.buyPrice || 0), 0),
            chargesTotal,
            exchangeRate: null,
        };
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
    async nextNo(tx, clientId) {
        const where = clientId ? { clientId } : {};
        const rows = await tx.deal.findMany({ where, select: { no: true } });
        const max = rows.reduce((mx, r) => {
            const n = parseInt(r.no, 10);
            return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        return String(max + 1);
    }
    txns(dealId, p) {
        const { client, supplier, treasury, commissionParty, date, no, sellTotal, buyTotal, chargesTotal, chargeNames, exchangeRate, paidIn, paidOut, nawlon, items, dto, createdById } = p;
        const writeTrade = sellTotal !== 0 || chargesTotal === 0;
        const writeBuy = buyTotal !== 0 || chargesTotal === 0;
        const usd = exchangeRate ? { exchangeRate } : {};
        const txns = [];
        if (writeTrade)
            txns.push({ date, type: 'بيع خارجي', partyId: client.id, debit: sellTotal, note: `بيع خارجي #${no}`, dealId, activity: 'TRADE' });
        if (chargesTotal !== 0)
            txns.push({ date, type: activity_1.INVOICE_CHARGES_TX_TYPE, partyId: client.id, debit: chargesTotal, note: `بنود شحن بيع خارجي #${no}${chargeNames.length ? ` (${chargeNames.join('، ')})` : ''}`, dealId, activity: 'SHIPPING' });
        if (writeBuy)
            txns.push({ date, type: 'شراء خارجي', partyId: supplier.id, credit: buyTotal, note: `شراء خارجي #${no}`, dealId, activity: 'TRADE', ...usd });
        if (paidIn > 0)
            txns.push({ date, type: 'تحصيل', partyId: client.id, treasuryId: treasury?.id ?? null, credit: paidIn, cashIn: paidIn, dealId });
        if (paidOut > 0)
            txns.push({ date, type: 'دفعة لمورد', partyId: supplier.id, treasuryId: treasury?.id ?? null, debit: paidOut, cashOut: paidOut, dealId });
        if (dto.commissionAmount && dto.commissionAmount > 0 && commissionParty)
            txns.push({ date, type: 'commission', partyId: commissionParty.id, credit: dto.commissionAmount, note: `commission صفقة #${no}`, dealId });
        if (nawlon > 0)
            txns.push({ date, type: 'ناولون', partyId: client.id, debit: nawlon, note: `ناولون صفقة #${no}`, dealId });
        for (const it of items) {
            const fTr = it.freightTreasuryId ?? treasury?.id ?? null;
            if ((it.freight || 0) > 0 && fTr)
                txns.push({ date, type: 'ناولون خارجي', treasuryId: fTr, cashOut: it.freight, note: it.freightNote || `ناولون خارجي صفقة #${no}`, dealId });
            const tTr = it.teaTreasuryId ?? treasury?.id ?? null;
            if ((it.tea || 0) > 0 && tTr)
                txns.push({ date, type: 'شاي', treasuryId: tTr, cashOut: it.tea, note: it.teaNote || `شاي صفقة #${no}`, dealId });
            if ((it.commission || 0) > 0 && it.commissionPartyId)
                txns.push({ date, type: 'commission', partyId: it.commissionPartyId, credit: it.commission, note: `عمولة صفقة #${no}`, dealId });
        }
        return createdById ? txns.map((t) => ({ ...t, createdById })) : txns;
    }
};
exports.DealsRepository = DealsRepository;
exports.DealsRepository = DealsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DealsRepository);
//# sourceMappingURL=deals.repository.js.map