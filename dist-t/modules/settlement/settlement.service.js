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
exports.SettlementService = void 0;
const common_1 = require("@nestjs/common");
const balances_service_1 = require("../balances/balances.service");
const settlement_repository_1 = require("./settlement.repository");
const settlement_items_repository_1 = require("./settlement-items.repository");
const item_split_1 = require("./item-split");
const settlement_ledger_repository_1 = require("./settlement-ledger.repository");
const settlement_trucks_1 = require("./settlement-trucks");
const settlement_shipping_1 = require("./settlement-shipping");
const r2 = (n) => (n < 0 ? -Math.round(-n * 100) / 100 : Math.round(n * 100) / 100);
const day = (d) => d.toISOString().slice(0, 10);
const utcDay = (iso) => new Date(`${iso.slice(0, 10)}T00:00:00.000Z`);
let SettlementService = class SettlementService {
    constructor(repo, items, ledger, balances, trucks, shipping) {
        this.repo = repo;
        this.items = items;
        this.ledger = ledger;
        this.balances = balances;
        this.trucks = trucks;
        this.shipping = shipping;
    }
    present(p) {
        return {
            id: p.uid,
            name: p.name,
            shareBasis: p.shareBasis,
            capital: p.capital,
            cartonExpense: p.cartonExpense,
            shippingEnabled: p.shippingEnabled,
            active: p.active,
            note: p.note,
            suppliers: p.suppliers.map((s) => ({
                id: s.supplier.uid,
                name: s.supplier.name,
                currency: s.supplier.currency,
            })),
            user: p.user ? { id: p.user.uid, name: p.user.name, username: p.user.username } : null,
        };
    }
    async partners(me) {
        const rows = me.admin ? await this.repo.partners() : await this.repo.partnersForUser(me.intId);
        return rows.map((p) => this.present(p));
    }
    async access(partnerUid, me) {
        const partner = await this.repo.partnerByUid(partnerUid);
        if (!me.admin && partner.userId !== me.intId) {
            throw new common_1.ForbiddenException('هذه التصفية ليست خاصة بحسابك');
        }
        return partner;
    }
    supplierIds(partner) {
        return partner.suppliers.map((s) => s.supplierId);
    }
    usesPriceLists(partner) {
        return partner.suppliers.length > 0;
    }
    requireSuppliersForLists(partner) {
        const ids = this.supplierIds(partner);
        if (!ids.length) {
            throw new common_1.BadRequestException(`لا يوجد مورد محدد لـ «${partner.name}»، لذلك لا توجد قوائم أسعار. حدد المورد من إعدادات التصفية.`);
        }
        return ids;
    }
    async createPartner(dto) {
        const { data, supplierIds } = await this.partnerData(dto);
        if (supplierIds)
            data.suppliers = { create: supplierIds.map((supplierId) => ({ supplierId })) };
        const partner = await this.repo.createPartner({ ...data, name: dto.name.trim() });
        await this.syncLedger(await this.repo.partnerByUid(partner.uid));
        return this.present(partner);
    }
    async updatePartner(uid, dto) {
        const partner = await this.repo.partnerByUid(uid);
        const { data, supplierIds } = await this.partnerData(dto);
        if (dto.name !== undefined)
            data.name = dto.name.trim();
        if (supplierIds) {
            data.suppliers = {
                deleteMany: {},
                create: supplierIds.map((supplierId) => ({ supplierId })),
            };
        }
        const updated = await this.repo.updatePartner(partner.id, data);
        await this.syncLedger(await this.repo.partnerByUid(uid));
        return this.present(updated);
    }
    async partnerData(dto) {
        const data = {};
        if (dto.shareBasis !== undefined)
            data.shareBasis = dto.shareBasis;
        if (dto.capital !== undefined)
            data.capital = dto.capital;
        if (dto.cartonExpense !== undefined)
            data.cartonExpense = dto.cartonExpense;
        if (dto.shippingEnabled !== undefined)
            data.shippingEnabled = dto.shippingEnabled;
        if (dto.active !== undefined)
            data.active = dto.active;
        if (dto.note !== undefined)
            data.note = dto.note || null;
        if (dto.userId !== undefined) {
            data.userId = dto.userId ? (await this.repo.findUserByUid(dto.userId)).id : null;
        }
        let supplierIds;
        if (dto.supplierIds !== undefined) {
            const ids = await Promise.all((dto.supplierIds ?? []).map(async (u) => (await this.repo.findPartyByUid(u)).id));
            supplierIds = [...new Set(ids)];
        }
        return { data, supplierIds };
    }
    async deletePartner(uid) {
        const partner = await this.repo.partnerByUid(uid);
        await this.repo.deletePartner(partner.id);
        if (partner.partyId)
            await this.ledger.deleteParty(partner.partyId);
        return { ok: true };
    }
    async weeks(supplierIds) {
        if (!supplierIds.length)
            return [];
        const lists = await this.repo.priceLists(supplierIds);
        return lists.map((l) => ({
            uid: l.uid,
            supplierId: l.supplierId,
            weekStart: l.weekStart,
            weekEnd: l.weekEnd,
            prices: new Map(l.items.map((i) => [i.productId, i.price])),
        }));
    }
    weekFor(weeks, date, productId) {
        const t = date.getTime();
        let found = null;
        for (const w of weeks) {
            if (w.weekStart.getTime() > t || t > w.weekEnd.getTime())
                continue;
            if (!w.prices.has(productId))
                continue;
            if (!found || w.weekStart.getTime() > found.weekStart.getTime())
                found = w;
        }
        return found;
    }
    periodFor(weeks, date) {
        const t = date.getTime();
        return weeks.find((w) => w.weekStart.getTime() <= t && t <= w.weekEnd.getTime()) ?? null;
    }
    async priceLists(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        this.assertListScope(partner, me);
        const ids = this.supplierIds(partner);
        if (!ids.length)
            return [];
        const lists = await this.repo.priceLists(ids);
        const latestBySupplier = new Map();
        for (const l of lists)
            latestBySupplier.set(l.supplierId, l.uid);
        return lists
            .map((l) => ({
            id: l.uid,
            supplier: { id: l.supplier.uid, name: l.supplier.name },
            weekStart: day(l.weekStart),
            weekEnd: day(l.weekEnd),
            note: l.note,
            itemCount: l.items.length,
            latest: latestBySupplier.get(l.supplierId) === l.uid,
            items: l.items.map((i) => ({
                id: i.uid,
                productId: i.product.uid,
                productName: i.product.name,
                unit: i.product.unit,
                price: i.price,
            })),
            createdAt: l.createdAt,
            updatedAt: l.updatedAt,
        }))
            .reverse();
    }
    async assertPeriodFree(supplierId, start, end, exceptUid) {
        if (end.getTime() < start.getTime()) {
            throw new common_1.BadRequestException('تاريخ النهاية يجب أن يكون بعد تاريخ البداية أو مساوياً له');
        }
        const clash = await this.repo.overlappingList(supplierId, start, end, exceptUid);
        if (clash) {
            throw new common_1.BadRequestException(`هذه الفترة متداخلة مع قائمة من ${day(clash.weekStart)} إلى ${day(clash.weekEnd)}. عدّلها بدلاً من إضافة قائمة جديدة`);
        }
    }
    async resolveListSupplier(partner, supplierUid) {
        const ids = this.requireSuppliersForLists(partner);
        if (supplierUid) {
            const party = await this.repo.findPartyByUid(supplierUid);
            if (!ids.includes(party.id)) {
                throw new common_1.BadRequestException(`«${party.name}» ليس من موردي «${partner.name}»`);
            }
            return party.id;
        }
        if (ids.length > 1)
            throw new common_1.BadRequestException('حدد المورد، فهذا الاسم مرتبط بأكثر من مورد');
        return ids[0];
    }
    assertListScope(partner, me) {
        if (!me.admin && partner.shareBasis === 'FIXED') {
            throw new common_1.ForbiddenException('طريقة حسابك تصفية ثابتة، فلا تُستخدم قوائم الأسعار');
        }
    }
    async createPriceList(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.assertListScope(partner, me);
        const supplierId = await this.resolveListSupplier(partner, dto.supplierId);
        const items = dto.items.filter((i) => i.price > 0);
        if (!items.length)
            throw new common_1.BadRequestException('أضف سعراً لصنف واحد على الأقل');
        if (items.length !== new Set(items.map((i) => i.productId)).size) {
            throw new common_1.BadRequestException('يوجد صنف مكرر في القائمة');
        }
        const weekStart = utcDay(dto.weekStart);
        const weekEnd = utcDay(dto.weekEnd);
        if (!me.admin) {
            const lists = await this.repo.priceLists([supplierId]);
            const latest = lists[lists.length - 1];
            if (latest && weekStart.getTime() <= latest.weekEnd.getTime()) {
                throw new common_1.ForbiddenException('إضافة فترة سابقة للمدير فقط، لأن الحسابات السابقة تقرأ منها');
            }
        }
        await this.assertPeriodFree(supplierId, weekStart, weekEnd);
        const list = await this.repo.createPriceList(supplierId, weekStart, weekEnd, dto, items);
        return {
            id: list.uid,
            weekStart: day(list.weekStart),
            weekEnd: day(list.weekEnd),
            itemCount: list.items.length,
        };
    }
    async updatePriceList(partnerUid, uid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.assertListScope(partner, me);
        const ids = this.requireSuppliersForLists(partner);
        const lists = await this.repo.priceLists(ids);
        const target = lists.find((l) => l.uid === uid);
        if (!target)
            throw new common_1.NotFoundException('قائمة الأسعار غير موجودة لموردي هذا الاسم');
        if (!me.admin) {
            const latest = lists.filter((l) => l.supplierId === target.supplierId).pop();
            if (latest?.uid !== uid) {
                throw new common_1.ForbiddenException('تعديل القوائم السابقة للمالك فقط، لأن الحسابات القديمة تقرأ منها');
            }
            const movesStart = dto.weekStart && day(target.weekStart) !== dto.weekStart;
            const movesEnd = dto.weekEnd && day(target.weekEnd) !== dto.weekEnd;
            if (movesStart || movesEnd) {
                throw new common_1.ForbiddenException('تغيير تواريخ الفترة للمالك فقط');
            }
        }
        if (dto.items?.length && dto.items.length !== new Set(dto.items.map((i) => i.productId)).size) {
            throw new common_1.BadRequestException('يوجد صنف مكرر في القائمة');
        }
        const weekStart = dto.weekStart ? utcDay(dto.weekStart) : undefined;
        const weekEnd = dto.weekEnd ? utcDay(dto.weekEnd) : undefined;
        if (weekStart || weekEnd) {
            await this.assertPeriodFree(target.supplierId, weekStart ?? target.weekStart, weekEnd ?? target.weekEnd, uid);
        }
        const list = await this.repo.updatePriceList(uid, dto, weekStart, weekEnd);
        return {
            id: list.uid,
            weekStart: day(list.weekStart),
            weekEnd: day(list.weekEnd),
            itemCount: list.items.length,
        };
    }
    async scopeProducts(partner, onlySupplierId) {
        const all = this.supplierIds(partner);
        const ids = onlySupplierId ? all.filter((i) => i === onlySupplierId) : all;
        if (!ids.length)
            return { ids: [], rows: [] };
        const lines = await this.repo.purchaseLines(ids);
        const fifo = lines.some((l) => l.invoice.currency === 'USD') ? await this.balances.usdFifo() : null;
        const usdRate = (invoiceId) => {
            const f = fifo?.byInvoice.get(invoiceId);
            return f && f.unpricedUsd <= 1e-9 && f.rate > 0 ? f.rate : 0;
        };
        return {
            ids: [...new Set(lines.map((l) => l.product.id))],
            rows: lines.map((l) => ({
                product: l.product,
                price: l.price,
                currency: l.invoice.currency,
                rate: l.invoice.currency === 'USD' ? usdRate(l.invoice.id) : (l.invoice.exchangeRate ?? 0),
            })),
        };
    }
    async products(partnerUid, me, supplierUid) {
        const partner = await this.access(partnerUid, me);
        this.assertListScope(partner, me);
        let only;
        if (supplierUid) {
            only = (await this.repo.findPartyByUid(supplierUid)).id;
            if (!this.supplierIds(partner).includes(only)) {
                throw new common_1.BadRequestException('هذا المورد ليس من موردي هذا الشريك');
            }
        }
        const [{ rows }, weeks] = await Promise.all([
            this.scopeProducts(partner, only),
            this.weeks(only ? [only] : this.supplierIds(partner)),
        ]);
        const lastList = new Map();
        for (const w of weeks)
            for (const [pid, price] of w.prices)
                lastList.set(pid, price);
        const byId = new Map();
        for (const row of rows) {
            const usd = row.currency === 'USD';
            byId.set(row.product.id, {
                id: row.product.uid,
                name: row.product.name,
                unit: row.product.unit,
                hidden: row.product.hidden,
                lastPurchasePrice: row.price > 0
                    ? (usd ? (row.rate > 0 ? r2(row.price * row.rate) : null) : row.price)
                    : null,
                lastPurchaseCurrency: row.currency,
                lastListPrice: lastList.get(row.product.id) ?? null,
            });
        }
        return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    }
    computeVehicle(invoice, weeks, scopeIds, partner, moves) {
        const warnings = [];
        const usdNoRate = invoice.currency === 'USD' && !(invoice.exchangeRate && invoice.exchangeRate > 0);
        const rate = invoice.currency === 'USD' ? (invoice.exchangeRate || 0) : 1;
        if (usdNoRate)
            warnings.push('فاتورة بالدولار بدون سعر صرف. الربح والنصيب غير محسوبين');
        const forced = new Map(invoice.itemWeeks.map((w) => [w.productId, w.priceList]));
        const period = this.periodFor(weeks, invoice.date);
        const lines = [];
        let capital = 0;
        let grossProfit = 0;
        let salesValue = 0;
        let cartons = 0;
        let unpriced = 0;
        for (const item of invoice.items) {
            if (item.product.service)
                continue;
            if (!scopeIds.has(item.product.id))
                continue;
            const forcedList = forced.get(item.product.id);
            const week = forcedList
                ? weeks.find((w) => w.uid === forcedList.uid) ?? null
                : this.weekFor(weeks, invoice.date, item.product.id);
            const listed = week?.prices.get(item.product.id);
            const purchasePrice = listed && listed > 0 ? listed : null;
            const salePrice = usdNoRate ? null : item.price * rate;
            if (salePrice !== null)
                salesValue += salePrice * item.qty;
            if (purchasePrice === null) {
                unpriced += 1;
                warnings.push(period
                    ? `${item.product.name}: لا يوجد سعر في قائمة ${day(period.weekStart)} → ${day(period.weekEnd)}`
                    : `${item.product.name}: لا توجد قائمة أسعار لتاريخ الفاتورة`);
            }
            else {
                capital += item.qty * purchasePrice;
                if (salePrice !== null)
                    grossProfit += (salePrice - purchasePrice) * item.qty;
                cartons += item.qty;
            }
            lines.push({
                id: item.uid,
                productId: item.product.uid,
                productName: item.product.name,
                unit: item.product.unit,
                qty: item.qty,
                salePrice: salePrice === null ? null : r2(salePrice),
                purchasePrice: purchasePrice === null ? null : r2(purchasePrice),
                capital: purchasePrice === null ? null : r2(item.qty * purchasePrice),
                profit: purchasePrice === null || salePrice === null
                    ? null
                    : r2((salePrice - purchasePrice) * item.qty),
                weekId: week?.uid ?? null,
                weekStart: week ? day(week.weekStart) : null,
                weekEnd: week ? day(week.weekEnd) : null,
                weekForced: forced.has(item.product.id),
            });
        }
        const vehicleRow = invoice.partnerVehicles[0];
        const cartonsOverridden = vehicleRow?.cartons != null;
        const effectiveCartons = cartonsOverridden ? vehicleRow.cartons : cartons;
        const opExpense = effectiveCartons * partner.cartonExpense;
        const profit = usdNoRate ? null : grossProfit - opExpense;
        const ownCapital = this.capitalAt(partner, invoice.date, moves);
        const needsPricing = unpriced > 0;
        const percent = capital > 0 && !needsPricing
            ? Math.min(100, (ownCapital / capital) * 100)
            : 0;
        const share = profit === null || needsPricing ? null : (profit * percent) / 100;
        if (needsPricing) {
            warnings.push(`${unpriced} صنف بدون سعر في هذه الفاتورة. الفاتورة كلها غير محسوبة حتى تُسعَّر أصنافها`);
        }
        else if (capital === 0 && lines.length) {
            warnings.push('لا يوجد صنف مسعّر في هذه الفاتورة، فالنصيب غير محسوب');
        }
        const plates = invoice.manifests
            .map((m) => [m.vehicleNo, m.trailerNo].filter(Boolean).join(' / '))
            .filter(Boolean);
        return {
            id: invoice.uid,
            selected: invoice.partnerVehicles.length > 0,
            invoiceNo: invoice.no,
            date: invoice.date,
            hidden: invoice.hidden,
            clientName: invoice.party?.name ?? '',
            currency: invoice.currency,
            exchangeRate: invoice.exchangeRate,
            needsRate: usdNoRate,
            noPricePeriod: !period && lines.length > 0,
            vehicleNo: plates.join(' + ') || null,
            vehicleLabel: invoice.manifests.map((m) => m.vehicleLabel).find(Boolean) ?? null,
            manifestNo: invoice.manifests.map((m) => m.no).join(' + ') || null,
            capital: r2(capital),
            salesValue: usdNoRate ? null : r2(salesValue),
            cartons: r2(effectiveCartons),
            cartonsOverridden,
            opExpense: r2(opExpense),
            ownCapital: r2(ownCapital),
            percent: r2(percent),
            grossProfit: usdNoRate ? null : r2(grossProfit),
            profit: profit === null ? null : r2(profit),
            share: share === null ? null : r2(share),
            rawProfit: profit,
            rawShare: share,
            rawCapital: capital,
            rawSales: usdNoRate ? null : salesValue,
            rowId: vehicleRow?.id ?? null,
            note: vehicleRow?.note ?? null,
            itemCount: lines.length,
            unpricedCount: unpriced,
            needsPricing,
            warnings,
            lines,
        };
    }
    async vehicles(partner, onlySelected) {
        const { ids: scopeIds } = await this.scopeProducts(partner);
        if (!scopeIds.length)
            return [];
        const [weeks, invoices, moves] = await Promise.all([
            this.weeks(this.supplierIds(partner)),
            this.repo.saleInvoices(scopeIds, partner.id, onlySelected),
            this.repo.capitalMovements(partner.id),
        ]);
        const scopeSet = new Set(scopeIds);
        return invoices.map((inv) => this.computeVehicle(inv, weeks, scopeSet, partner, moves));
    }
    capitalAt(partner, date, moves) {
        const t = date.getTime();
        return moves.reduce((sum, m) => (m.date.getTime() <= t ? sum + m.amount : sum), partner.capital);
    }
    async overview(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        const supplierAccount = me.admin ? await this.supplierAccount(partner) : null;
        const shipList = this.shippingOn(partner) ? await this.shipping.list(partner.id, me.admin) : [];
        const shippingPart = {
            shippingTotals: this.shippingOn(partner) ? {
                due: r2(shipList.reduce((s, v) => s + (v.posted ? v.rawAmount : 0), 0)),
                unposted: r2(shipList.reduce((s, v) => s + (!v.posted && v.priced ? v.rawAmount : 0), 0)),
                unpostedCount: shipList.filter((v) => !v.posted && v.priced).length,
                vehicles: shipList.filter((v) => v.approved).length,
                needsAmount: shipList.filter((v) => v.approved && !v.priced).length,
                pending: shipList.filter((v) => !v.approved).length,
            } : null,
            shipping: this.shippingForViewer(shipList, me),
        };
        if (partner.shareBasis === 'FIXED') {
            const [list, moves] = await Promise.all([this.fixedItems(partner), this.repo.capitalMovements(partner.id)]);
            await this.syncLedger(partner, list, undefined, shipList);
            return {
                ...shippingPart,
                partner: this.present(partner),
                totals: null,
                fixedTotals: {
                    capital: r2(partner.capital + moves.reduce((s, m) => s + m.amount, 0)),
                    due: r2(list.reduce((s, v) => s + (v.posted ? v.rawAmount : 0), 0)),
                    unposted: r2(list.reduce((s, v) => s + (!v.posted && v.amount != null ? v.rawAmount : 0), 0)),
                    unpostedCount: list.filter((v) => !v.posted && v.amount != null).length,
                    qty: r2(list.reduce((s, v) => s + (v.amount == null ? 0 : v.qty), 0)),
                    items: list.filter((v) => v.approved).length,
                    needsAmount: list.filter((v) => v.approved && v.amount == null).length,
                    pending: list.filter((v) => !v.approved).length,
                },
                supplierAccount,
                fixed: this.forViewer(list, me),
                vehicles: [],
            };
        }
        const [list, moves] = await Promise.all([
            this.vehicles(partner, true),
            this.repo.capitalMovements(partner.id),
        ]);
        const trucks = await this.trucks.compute(partner, moves);
        await this.syncLedger(partner, undefined, trucks, shipList);
        const counted = list.filter((v) => v.rawShare !== null);
        const truckShare = trucks.reduce((s, t) => s + (t.computable ? t.rawShare : 0), 0);
        const totals = {
            partnerCapital: r2(partner.capital + moves.reduce((s, m) => s + m.amount, 0)),
            openingCapital: partner.capital,
            share: r2(counted.reduce((s, v) => s + (v.rawShare ?? 0), 0) + truckShare),
            invoiceShare: r2(counted.reduce((s, v) => s + (v.rawShare ?? 0), 0)),
            truckShare: r2(truckShare),
            trucks: trucks.length,
            trucksNotComputed: trucks.filter((t) => !t.computable).length,
            profit: r2(counted.reduce((s, v) => s + (v.rawProfit ?? 0), 0)),
            capital: r2(list.reduce((s, v) => s + v.rawCapital, 0)),
            sales: r2(list.reduce((s, v) => s + (v.rawSales ?? 0), 0)),
            vehicles: list.length,
            needsRate: list.filter((v) => v.needsRate).length,
            needsPricing: list.filter((v) => v.needsPricing).length,
        };
        return {
            ...shippingPart,
            partner: this.present(partner),
            totals,
            fixedTotals: null,
            fixed: null,
            supplierAccount,
            vehicles: list.map(({ lines, rawProfit, rawShare, rawCapital, rawSales, rowId, ...rest }) => rest),
            trucks: trucks.map((t) => this.truckSummary(t)),
        };
    }
    truckSummary(t) {
        const { rowId, products, sales, saleShares, rawProfit, rawShare, ...rest } = t;
        return { ...rest, salesCount: saleShares.length };
    }
    async truckCandidates(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        this.requireCapitalBasis(partner);
        const rows = await this.repo.truckCandidates(this.supplierIds(partner), partner.id);
        return rows.map((inv) => {
            const goods = inv.items.filter((it) => !it.product.service);
            const m = inv.manifests[0];
            return {
                id: inv.uid,
                invoiceNo: inv.no,
                date: day(inv.date),
                supplierName: inv.party?.name ?? '',
                currency: inv.currency,
                vehicleNo: m?.vehicleNo ?? null,
                vehicleLabel: m?.vehicleLabel ?? null,
                manifestNo: m?.no ?? null,
                qty: r2(goods.reduce((s, it) => s + it.qty, 0)),
                value: r2(goods.reduce((s, it) => s + it.qty * it.price, 0)),
                selected: inv.partnerTrucks.length > 0,
            };
        });
    }
    async addTrucks(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.requireCapitalBasis(partner);
        const map = await this.repo.truckInvoiceIdsByUid(dto.invoiceIds, this.supplierIds(partner));
        const added = await this.repo.addTrucks(partner.id, [...map.values()]);
        await this.syncLedger(partner);
        return { ok: true, added, skipped: map.size - added };
    }
    async removeTruck(partnerUid, invoiceUid, me) {
        const partner = await this.access(partnerUid, me);
        const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
        return this.repo.removeTruck(partner.id, invoiceId);
    }
    shippingOn(partner) {
        return partner.shippingEnabled;
    }
    requireShipping(partner) {
        if (!this.shippingOn(partner)) {
            throw new common_1.BadRequestException(`تصفية الشحن غير مفعلة لـ «${partner.name}». فعّلها من إعدادات التصفية.`);
        }
    }
    shippingForViewer(list, me) {
        return list.map(({ rowId, postingRowId, rawAmount, ...rest }) => (me.admin ? rest : { ...rest, profit: null }));
    }
    async shippingCandidates(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        this.requireShipping(partner);
        return this.shipping.candidates(partner.id, me.admin);
    }
    async addShipping(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.requireShipping(partner);
        const res = await this.shipping.add(partner.id, dto.manifestIds, me.admin);
        return { ok: true, ...res };
    }
    async removeShipping(partnerUid, manifestUid, me) {
        const partner = await this.access(partnerUid, me);
        if (!me.admin)
            throw new common_1.ForbiddenException('إزالة العربيات للمدير فقط');
        return this.shipping.remove(partner.id, manifestUid);
    }
    async setShippingAmount(partnerUid, manifestUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.requireShipping(partner);
        const { posted } = await this.shipping.setAmount(partner.id, manifestUid, Number(dto.amount));
        if (posted)
            await this.syncLedger(partner);
        return { ok: true };
    }
    async truck(partnerUid, invoiceUid, me) {
        const partner = await this.access(partnerUid, me);
        const moves = await this.repo.capitalMovements(partner.id);
        const found = (await this.trucks.compute(partner, moves)).find((t) => t.id === invoiceUid);
        if (!found)
            throw new common_1.NotFoundException('هذه الفاتورة غير محددة في التصفية');
        const { rowId, saleShares, rawProfit, rawShare, ...rest } = found;
        return {
            ...rest,
            saleShares: saleShares.map((g) => ({
                invoiceId: g.uid, invoiceNo: g.no, date: day(g.date), profit: r2(g.profit), share: r2(g.share),
            })),
        };
    }
    async fixedItems(partner) {
        const rows = await this.items.selected(partner.id);
        const usd = rows.some((r) => r.invoice?.currency === 'USD' || r.deal?.supplier.currency === 'USD');
        const fifo = usd ? await this.balances.usdFifo() : null;
        const invoiceFx = (inv) => {
            if (inv.currency !== 'USD')
                return 1;
            const f = fifo?.byInvoice.get(inv.id);
            return f && f.unpricedUsd <= 1e-9 && f.rate > 0 ? f.rate : null;
        };
        const dealFx = (deal) => {
            if (deal.supplier.currency !== 'USD')
                return 1;
            const legs = deal.transactions.map((t) => fifo?.byTx.get(t.id));
            if (!legs.length || legs.some((l) => !l || l.unpricedUsd > 1e-9))
                return null;
            const priced = legs.reduce((s, l) => s + (l?.pricedUsd ?? 0), 0);
            return priced > 0 ? legs.reduce((s, l) => s + (l?.egp ?? 0), 0) / priced : null;
        };
        const partKey = (r) => `${r.invoiceId ?? ''}:${r.dealId ?? ''}:${r.productId}`;
        const parts = new Map();
        for (const r of rows)
            parts.set(partKey(r), [...(parts.get(partKey(r)) ?? []), r]);
        const list = rows.flatMap((r) => {
            let doc;
            if (r.invoice) {
                const inv = r.invoice;
                doc = {
                    kind: 'invoice', uid: inv.uid, no: inv.no, date: inv.date, supplierName: inv.party?.name ?? '',
                    currency: inv.currency, buyer: inv.transactions[0]?.createdBy?.name ?? null,
                    lines: inv.items.filter((it) => it.productId === r.productId), fx: invoiceFx(inv),
                };
            }
            else if (r.deal) {
                const d = r.deal;
                doc = {
                    kind: 'deal', uid: d.uid, no: d.no, date: d.date, supplierName: d.supplier?.name ?? '',
                    currency: d.supplier.currency, buyer: d.transactions.find((t) => t.createdBy)?.createdBy?.name ?? null,
                    lines: d.items.filter((it) => it.productId === r.productId).map((it) => ({ qty: it.qty, price: it.buyPrice })),
                    fx: dealFx(d),
                };
            }
            else {
                return [];
            }
            const docQty = doc.lines.reduce((s, it) => s + it.qty, 0);
            const docValue = doc.fx == null ? null : doc.lines.reduce((s, it) => s + it.qty * it.price, 0) * doc.fx;
            const split = (0, item_split_1.splitQty)(docQty, parts.get(partKey(r)).map(settlement_items_repository_1.splitRow));
            const qty = split.qty.get(r.id) ?? 0;
            const value = docValue == null ? null : docQty > 0 ? (docValue * qty) / docQty : 0;
            const live = !r.approved ? null
                : r.rate != null ? qty * r.rate
                    : r.percent != null && value != null ? (value * r.percent) / 100
                        : null;
            const posted = r.posting != null && r.postedAmount != null;
            const raw = posted ? r.postedAmount : live;
            const shownQty = posted ? (r.postedQty ?? qty) : qty;
            const shownValue = posted
                ? (r.postedPrice != null ? r.postedPrice * shownQty : null)
                : value;
            return [{
                    id: r.uid,
                    rowId: r.id,
                    kind: doc.kind,
                    invoiceId: doc.uid,
                    productId: r.product.uid,
                    approved: r.approved,
                    priced: r.approved && (r.rate != null || r.percent != null),
                    posted,
                    posting: r.posting ? { id: r.posting.uid, no: r.posting.no, date: r.posting.date } : null,
                    postingRowId: r.postingId,
                    unitPrice: shownValue != null && shownQty > 0 ? r2(shownValue / shownQty) : null,
                    invoiceNo: doc.no,
                    date: doc.date,
                    supplierName: doc.supplierName,
                    buyer: doc.buyer,
                    currency: doc.currency,
                    productName: r.product.name,
                    unit: r.product.unit,
                    qty: r2(shownQty),
                    docQty: r2(docQty),
                    partial: docQty - shownQty > item_split_1.QTY_EPS,
                    maxQty: r2(shownQty + split.left),
                    value: shownValue == null ? null : r2(shownValue),
                    rate: r.rate,
                    percent: r.percent,
                    amount: raw == null ? null : r2(raw),
                    rawAmount: raw ?? 0,
                }];
        });
        return list.sort((a, b) => b.date.getTime() - a.date.getTime());
    }
    docLabel(v) {
        return `${v.kind === 'deal' ? 'بيع خارجي' : 'فاتورة شراء'} #${v.invoiceNo}`;
    }
    forViewer(list, me) {
        return list.map(({ rawAmount, rowId, postingRowId, ...rest }) => (me.admin ? rest : { ...rest, value: null, rate: null, percent: null, unitPrice: null }));
    }
    async fixedList(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        this.requireFixedBasis(partner);
        return this.forViewer(await this.fixedItems(partner), me);
    }
    requireFixedBasis(partner) {
        if (partner.shareBasis !== 'FIXED') {
            throw new common_1.BadRequestException(`طريقة تصفية «${partner.name}» ليست ثابتة`);
        }
    }
    async searchItems(partnerUid, q, from, to, me) {
        const partner = await this.access(partnerUid, me);
        this.requireFixedBasis(partner);
        const words = (0, settlement_items_repository_1.normalizeAr)(q ?? '').split(/\s+/).filter(Boolean);
        if (!words.length)
            return [];
        const lines = (await this.items.purchaseLines(from ? utcDay(from) : undefined, to ? utcDay(to) : undefined))
            .filter((l) => {
            const name = (0, settlement_items_repository_1.normalizeAr)(l.product.name);
            return words.every((w) => name.includes(w));
        });
        const invIds = [...new Set(lines.filter((l) => l.kind === 'invoice').map((l) => l.docId))];
        const dealIds = [...new Set(lines.filter((l) => l.kind === 'deal').map((l) => l.docId))];
        const marks = await this.items.marks(partner.id, invIds, dealIds);
        const mark = new Map();
        for (const m of marks) {
            const k = m.dealId ? `deal:${m.dealId}:${m.productId}` : `invoice:${m.invoiceId}:${m.productId}`;
            mark.set(k, [...(mark.get(k) ?? []), m]);
        }
        const docs = new Map();
        for (const l of lines) {
            const key = `${l.kind}:${l.docId}`;
            let doc = docs.get(key);
            if (!doc) {
                doc = {
                    kind: l.kind, invoiceId: l.docUid, invoiceNo: l.no, date: l.date,
                    supplierName: l.supplierName, buyer: l.buyer, items: new Map(),
                };
                docs.set(key, doc);
            }
            const it = doc.items.get(l.productId);
            if (it) {
                it.qty += l.qty;
                continue;
            }
            doc.items.set(l.productId, {
                productId: l.product.uid, productName: l.product.name, unit: l.product.unit,
                qty: l.qty, marks: mark.get(`${key}:${l.productId}`) ?? [],
            });
        }
        return [...docs.values()].map((doc) => ({
            ...doc,
            items: [...doc.items.values()].map(({ marks: picked, ...it }) => {
                const { qty, left } = (0, item_split_1.splitQty)(it.qty, picked.map(settlement_items_repository_1.splitRow));
                return {
                    ...it,
                    qty: r2(it.qty),
                    left: r2(left),
                    picks: picked.map((m) => ({
                        id: m.uid, qty: r2(qty.get(m.id) ?? 0), approved: m.approved, posted: m.postingId != null && m.postedAmount != null,
                    })),
                };
            }),
        }));
    }
    async addItems(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.requireFixedBasis(partner);
        const keys = await this.items.resolve(dto.items);
        const added = await this.items.add(partner.id, keys, me.admin);
        await this.syncLedger(partner);
        return { ok: true, added, skipped: keys.length - added };
    }
    checkQty(qty, item) {
        const whole = Math.abs(item.maxQty - item.docQty) <= item_split_1.QTY_EPS;
        if (qty == null)
            return whole ? null : item.maxQty;
        if (!(qty > 0))
            throw new common_1.BadRequestException('الكمية يجب أن تكون أكبر من صفر');
        if (qty > item.maxQty + item_split_1.QTY_EPS) {
            throw new common_1.BadRequestException(`الكمية أكبر من المتاح من الصنف في المستند (${item.maxQty})`);
        }
        return whole && Math.abs(qty - item.docQty) <= item_split_1.QTY_EPS ? null : qty;
    }
    async setItemQty(partnerUid, itemUid, qty, me) {
        const partner = await this.access(partnerUid, me);
        this.requireFixedBasis(partner);
        if (!me.admin)
            throw new common_1.ForbiddenException('تعديل الكمية للمدير فقط');
        const row = await this.items.byUid(partner.id, itemUid);
        if (row.postingId)
            throw new common_1.BadRequestException('الصنف مرحّل لكشف الحساب. عدّله من الأرشيف');
        const item = (await this.fixedItems(partner)).find((v) => v.rowId === row.id);
        if (!item)
            throw new common_1.NotFoundException('هذا الصنف غير محدد في التصفية');
        await this.items.setQty(row.id, this.checkQty(qty, item));
        const list = await this.fixedItems(partner);
        await this.syncLedger(partner, list);
        return this.forViewer(list.filter((v) => v.rowId === row.id), me)[0];
    }
    async removeItem(partnerUid, itemUid, me) {
        const partner = await this.access(partnerUid, me);
        if (!me.admin)
            throw new common_1.ForbiddenException('إزالة الأصناف للمدير فقط');
        const row = await this.items.byUid(partner.id, itemUid);
        if (row.postingId)
            throw new common_1.BadRequestException('الصنف مرحّل لكشف الحساب. احذف الترحيل أولاً');
        await this.items.remove(row.id);
        return { ok: true };
    }
    async setItemRate(partnerUid, itemUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.requireFixedBasis(partner);
        const data = this.checkRate(dto);
        const row = await this.items.byUid(partner.id, itemUid);
        if (row.postingId)
            throw new common_1.BadRequestException('الصنف مرحّل لكشف الحساب. عدّله من الأرشيف');
        await this.items.update(row.id, { ...data, approved: true });
        const list = await this.fixedItems(partner);
        await this.syncLedger(partner, list);
        const found = this.forViewer(list.filter((v) => v.id === row.uid), me)[0];
        if (!found)
            throw new common_1.NotFoundException('هذا الصنف غير محدد في التصفية');
        return found;
    }
    checkRate(dto) {
        if (dto.percent != null) {
            if (!(dto.percent > 0) || dto.percent > 100) {
                throw new common_1.BadRequestException('النسبة يجب أن تكون أكبر من صفر وحتى 100%');
            }
            return { rate: null, percent: dto.percent };
        }
        if (!(Number(dto.rate) > 0))
            throw new common_1.BadRequestException('المبلغ للوحدة يجب أن يكون أكبر من صفر');
        return { rate: Number(dto.rate), percent: null };
    }
    async editPosted(partnerUid, itemUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.requireFixedBasis(partner);
        if (!me.admin)
            throw new common_1.ForbiddenException('تعديل الأرشيف للمدير فقط');
        const rate = this.checkRate(dto);
        const row = await this.items.byUid(partner.id, itemUid);
        const item = (await this.fixedItems(partner)).find((v) => v.rowId === row.id);
        if (!item?.posted)
            throw new common_1.BadRequestException('الصنف غير مرحّل. عدّله من «الأصناف»');
        const qty = this.checkQty(dto.qty, item);
        const postedQty = qty ?? item.maxQty;
        if (rate.percent != null && row.postedPrice == null) {
            throw new common_1.BadRequestException('سعر شراء الصنف غير معروف، فلا يمكن حساب النسبة. اكتب مبلغاً للوحدة');
        }
        const postedAmount = r2(rate.rate != null ? postedQty * rate.rate : (postedQty * row.postedPrice * rate.percent) / 100);
        if (!(postedAmount > 0))
            throw new common_1.BadRequestException('المستحق يجب أن يكون أكبر من صفر');
        await this.items.updatePosted(row.id, { qty, ...rate, postedQty, postedAmount });
        const list = await this.fixedItems(partner);
        await this.syncLedger(partner, list);
        await this.syncCapitalAfterFixed();
        return this.forViewer(list.filter((v) => v.rowId === row.id), me)[0];
    }
    async postItems(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        if (partner.shareBasis !== 'FIXED' && !this.shippingOn(partner))
            this.requireFixedBasis(partner);
        const ready = partner.shareBasis === 'FIXED'
            ? (await this.fixedItems(partner)).filter((v) => !v.posted && v.amount != null && v.rawAmount > 0)
            : [];
        const readyShip = this.shippingOn(partner)
            ? (await this.shipping.list(partner.id, false)).filter((v) => !v.posted && v.priced && v.rawAmount > 0)
            : [];
        if (!ready.length && !readyShip.length)
            throw new common_1.BadRequestException('لا توجد أصناف أو عربيات مسعّرة غير مرحّلة');
        const posting = await this.items.createPosting(partner.id, {
            date: dto.date ? utcDay(dto.date) : utcDay(new Date().toISOString()),
            note: dto.note || null,
            createdById: me.intId,
        }, ready.map((v) => ({ id: v.rowId, qty: v.qty, price: v.unitPrice, amount: r2(v.rawAmount) })), readyShip.map((v) => ({ id: v.rowId, amount: r2(v.rawAmount) })));
        await this.syncLedger(partner);
        if (ready.length)
            await this.syncCapitalAfterFixed();
        const amount = ready.reduce((s, v) => s + v.rawAmount, 0) + readyShip.reduce((s, v) => s + v.rawAmount, 0);
        return { ok: true, id: posting.uid, no: posting.no, count: ready.length + readyShip.length, amount: r2(amount) };
    }
    async deletePosting(partnerUid, postingUid, me) {
        const partner = await this.access(partnerUid, me);
        const posting = await this.items.postingByUid(partner.id, postingUid);
        await this.items.deletePosting(posting.id);
        await this.syncLedger(partner);
        await this.syncCapitalAfterFixed();
        return { ok: true };
    }
    async syncCapitalAfterFixed() {
        for (const p of await this.repo.capitalPartnersWithTrucks()) {
            await this.syncLedger(await this.repo.partnerByUid(p.uid));
        }
    }
    async postingDetail(partnerUid, postingUid, me) {
        const partner = await this.access(partnerUid, me);
        const posting = await this.items.postingByUid(partner.id, postingUid);
        const list = partner.shareBasis === 'FIXED'
            ? (await this.fixedItems(partner)).filter((v) => v.postingRowId === posting.id)
            : [];
        const ship = (await this.shipping.list(partner.id, me.admin)).filter((v) => v.postingRowId === posting.id);
        return {
            id: posting.uid,
            no: posting.no,
            date: posting.date,
            note: posting.note,
            total: r2(list.reduce((s, v) => s + v.rawAmount, 0) + ship.reduce((s, v) => s + v.rawAmount, 0)),
            items: this.forViewer(list, me),
            vehicles: this.shippingForViewer(ship, me),
        };
    }
    async capital(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        const rows = await this.repo.capitalMovements(partner.id);
        const movements = rows.reduce((s, m) => s + m.amount, 0);
        return {
            opening: partner.capital,
            movements: r2(movements),
            current: r2(partner.capital + movements),
            entries: rows.map((m) => ({
                id: m.uid,
                date: m.date,
                amount: m.amount,
                note: m.note,
                createdByName: m.createdBy?.name ?? null,
                createdAt: m.createdAt,
            })),
        };
    }
    async addCapitalMovement(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        if (!dto.amount)
            throw new common_1.BadRequestException('اكتب مبلغ الإضافة أو النقص');
        const treasuryId = dto.settle ? null : await this.moneyTreasury(dto.treasuryId);
        await this.ledger.createCapitalMovement({
            partnerId: partner.id,
            date: utcDay(dto.date),
            amount: dto.amount,
            note: dto.note || null,
            createdById: me.intId,
            treasuryId,
        });
        await this.syncLedger(partner);
        return this.capital(partnerUid, me);
    }
    async moneyTreasury(treasuryUid) {
        if (!treasuryUid)
            throw new common_1.BadRequestException('اختر الخزنة أو التسوية');
        return this.ledger.egpTreasuryId(treasuryUid);
    }
    async deleteCapitalMovement(partnerUid, uid, me) {
        const partner = await this.access(partnerUid, me);
        const row = await this.repo.capitalMovementByUid(partner.id, uid);
        await this.repo.deleteCapitalMovement(row.id);
        return this.capital(partnerUid, me);
    }
    async payments(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        const rows = await this.repo.payments(partner.id);
        return {
            total: r2(rows.reduce((s, p) => s + p.amount, 0)),
            entries: rows.map((p) => ({
                id: p.uid,
                date: p.date,
                amount: p.amount,
                note: p.note,
                createdByName: p.createdBy?.name ?? null,
                createdAt: p.createdAt,
            })),
        };
    }
    async addPayment(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        if (!(dto.amount > 0))
            throw new common_1.BadRequestException('اكتب مبلغ الدفعة');
        const treasuryId = await this.moneyTreasury(dto.treasuryId);
        await this.ledger.createPayment({
            partnerId: partner.id,
            date: utcDay(dto.date),
            amount: dto.amount,
            note: dto.note || null,
            createdById: me.intId,
            treasuryId,
        });
        await this.syncLedger(partner);
        return this.payments(partnerUid, me);
    }
    async deletePayment(partnerUid, uid, me) {
        const partner = await this.access(partnerUid, me);
        const row = await this.repo.paymentByUid(partner.id, uid);
        await this.repo.deletePayment(row.id);
        return this.payments(partnerUid, me);
    }
    async statement(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        return this.buildStatement(partner, me);
    }
    async buildStatement(partner, me) {
        const fixed = partner.shareBasis === 'FIXED';
        let rows;
        const shipList = this.shippingOn(partner) ? await this.shipping.list(partner.id, false) : [];
        const groups = new Map();
        const addToGroup = (p, amount, kind) => {
            const g = groups.get(p.id) ?? { no: p.no, date: p.date, amount: 0, items: 0, vehicles: 0 };
            g.amount += amount;
            g[kind] += 1;
            groups.set(p.id, g);
        };
        if (fixed) {
            const list = await this.fixedItems(partner);
            await this.syncLedger(partner, list, undefined, shipList);
            for (const v of list)
                if (v.posted && v.posting)
                    addToGroup(v.posting, v.rawAmount, 'items');
            rows = [];
        }
        else {
            const list = await this.vehicles(partner, true);
            const trucks = await this.trucks.compute(partner, await this.repo.capitalMovements(partner.id));
            await this.syncLedger(partner, undefined, trucks, shipList);
            const truckRows = trucks.filter((t) => t.computable).flatMap((t) => t.saleShares
                .filter((g) => r2(g.share) !== 0)
                .map((g) => ({
                date: g.date,
                label: t.vehicleNo ? `عربية ${t.vehicleNo}` : `عربية فاتورة شراء #${t.invoiceNo}`,
                source: `فاتورة بيع #${g.no}: صافي ربح ${r2(g.profit)} × ${t.percent}%`,
                amount: g.share,
                kind: 'DUE',
            })));
            rows = list
                .filter((v) => v.rawShare !== null && v.rawCapital > 0)
                .map((v) => ({
                date: v.date,
                label: v.vehicleNo ? `عربية ${v.vehicleNo}` : `فاتورة #${v.invoiceNo}`,
                source: `صافي ربح ${r2(v.rawProfit ?? 0)} × ${v.percent}%${v.clientName ? ` — ${v.clientName}` : ''}`,
                amount: v.rawShare ?? 0,
                kind: 'DUE',
            }));
            rows.push(...truckRows);
        }
        for (const v of shipList)
            if (v.posted && v.posting)
                addToGroup(v.posting, v.rawAmount, 'vehicles');
        for (const [id, g] of groups) {
            rows.push({
                date: g.date,
                label: `تصفية — ترحيل #${g.no}`,
                source: [g.items ? `${g.items} صنف` : '', g.vehicles ? `${g.vehicles} عربية شحن` : ''].filter(Boolean).join(' · '),
                amount: g.amount,
                kind: 'DUE',
                id,
                posting: true,
            });
        }
        const dues = rows.reduce((s, r) => s + r.amount, 0);
        const moves = await this.repo.capitalMovements(partner.id);
        const paidIn = partner.capital + moves.reduce((s, m) => s + Math.max(m.amount, 0), 0);
        const capitalOut = moves.reduce((s, m) => s + Math.max(-m.amount, 0), 0);
        {
            for (const m of moves) {
                rows.push({
                    date: m.date,
                    label: m.amount < 0 ? 'سحب' : 'مدفوعات',
                    source: `${m.note || (m.amount < 0 ? 'نقص من رأس المال' : 'إضافة لرأس المال')}${m.treasuryId == null ? ' — تسوية' : ''}`,
                    amount: m.amount,
                    kind: m.amount < 0 ? 'PAYMENT' : 'CAPITAL',
                    id: m.uid,
                    capital: true,
                });
            }
        }
        const paymentRows = await this.repo.payments(partner.id);
        for (const p of paymentRows) {
            rows.push({
                date: p.date,
                label: 'سحب',
                source: p.note || (p.createdBy?.name ? `سجّلها ${p.createdBy.name}` : 'دفعة مستلمة'),
                amount: -p.amount,
                kind: 'PAYMENT',
                id: p.uid,
            });
        }
        const paid = paymentRows.reduce((s, p) => s + p.amount, 0) + capitalOut;
        const order = { CAPITAL: 0, DUE: 1, PAYMENT: 2 };
        rows.sort((a, b) => (a.date.getTime() - b.date.getTime()) || order[a.kind] - order[b.kind]);
        if (partner.capital) {
            rows.unshift({
                date: partner.createdAt, label: 'مدفوعات', source: 'رأس المال الافتتاحي',
                amount: partner.capital, kind: 'CAPITAL',
            });
        }
        let running = 0;
        const entries = rows.map((r) => {
            running += r.amount;
            return {
                id: r.id ?? null,
                kind: r.kind,
                capital: !!r.capital,
                posting: !!r.posting,
                date: r.date,
                label: r.label,
                source: r.source,
                amount: r2(r.amount),
                balance: r2(running),
            };
        });
        return {
            partner: this.present(partner),
            capital: r2(paidIn),
            dues: r2(dues),
            paid: r2(paid),
            total: r2(paidIn + dues - paid),
            entries,
        };
    }
    async report() {
        const partners = await this.repo.partners();
        const rows = [];
        for (const p of partners) {
            const partner = await this.repo.partnerByUid(p.uid);
            const s = await this.buildStatement(partner, { admin: true, intId: 0 });
            rows.push({
                id: partner.uid,
                name: partner.name,
                shareBasis: partner.shareBasis,
                active: partner.active,
                capital: s.capital,
                dues: s.dues,
                paid: s.paid,
                balance: s.total,
            });
        }
        return {
            rows,
            totals: {
                capital: r2(rows.reduce((a, r) => a + r.capital, 0)),
                dues: r2(rows.reduce((a, r) => a + r.dues, 0)),
                paid: r2(rows.reduce((a, r) => a + r.paid, 0)),
                balance: r2(rows.reduce((a, r) => a + r.balance, 0)),
            },
        };
    }
    async syncLedger(partner, items, computedTrucks, computedShipping) {
        const fixed = partner.shareBasis === 'FIXED';
        const capital = partner.shareBasis === 'CAPITAL';
        const ship = this.shippingOn(partner);
        const partyId = await this.ledger.ensureParty(partner);
        const [list, vehicles, moves, payments, shipping] = await Promise.all([
            fixed ? (items ?? this.fixedItems(partner)) : Promise.resolve([]),
            capital ? this.vehicles(partner, true) : Promise.resolve([]),
            this.ledger.capitalRows(partner.id),
            this.ledger.paymentRows(partner.id),
            ship ? (computedShipping ?? this.shipping.list(partner.id, false)) : Promise.resolve([]),
        ]);
        const trucks = !capital ? [] : (computedTrucks ?? await this.trucks.compute(partner, await this.repo.capitalMovements(partner.id)));
        const rows = [];
        const base = { debit: 0, credit: 0, cashIn: 0, cashOut: 0, expAmt: 0 };
        for (const m of moves) {
            if (!m.amount)
                continue;
            const a = r2(Math.abs(m.amount));
            const cash = m.treasuryId != null;
            rows.push({
                ...base,
                partnerCapitalId: m.id,
                type: settlement_ledger_repository_1.LEDGER_TYPES.capital,
                date: m.date,
                treasuryId: m.treasuryId,
                ...(m.amount > 0 ? { credit: a, cashIn: cash ? a : 0 } : { debit: a, cashOut: cash ? a : 0 }),
                note: `${m.note || `${m.amount > 0 ? 'إضافة لرأس مال' : 'نقص من رأس مال'} ${partner.name}`}${cash ? '' : ' — تسوية'}`,
                createdById: m.createdById,
            });
        }
        for (const p of payments) {
            if (!(p.amount > 0))
                continue;
            const a = r2(p.amount);
            rows.push({
                ...base,
                partnerPaymentId: p.id,
                type: settlement_ledger_repository_1.LEDGER_TYPES.payment,
                date: p.date,
                treasuryId: p.treasuryId,
                debit: a,
                cashOut: p.treasuryId != null ? a : 0,
                note: p.note || `سحب ${partner.name}`,
                createdById: p.createdById,
            });
        }
        for (const v of list) {
            const a = r2(v.rawAmount);
            if (!v.posted || v.amount == null || !(a > 0))
                continue;
            rows.push({
                ...base,
                partnerItemId: v.rowId,
                type: settlement_ledger_repository_1.LEDGER_TYPES.due,
                date: v.date,
                treasuryId: null,
                credit: a,
                expAmt: a,
                note: `${v.productName} — ${this.docLabel(v)}: ${v.rate != null
                    ? `${r2(v.qty)} × ${v.rate} ج.م` : `${v.percent}% من ${r2(v.value ?? 0)} ج.م`}`,
                createdById: null,
            });
        }
        for (const v of vehicles) {
            if (v.rowId == null || v.rawShare === null || !(v.rawCapital > 0))
                continue;
            const a = r2(Math.abs(v.rawShare));
            if (!a)
                continue;
            rows.push({
                ...base,
                partnerVehicleId: v.rowId,
                type: settlement_ledger_repository_1.LEDGER_TYPES.share,
                date: v.date,
                treasuryId: null,
                ...(v.rawShare > 0 ? { credit: a } : { debit: a }),
                note: `${v.vehicleNo ? `عربية ${v.vehicleNo}` : `فاتورة #${v.invoiceNo}`}: صافي ربح ${r2(v.rawProfit ?? 0)} × ${v.percent}%`,
                createdById: null,
            });
        }
        for (const t of trucks) {
            if (!t.computable)
                continue;
            const label = t.vehicleNo ? `عربية ${t.vehicleNo}` : `عربية فاتورة شراء #${t.invoiceNo}`;
            for (const g of t.saleShares) {
                const a = r2(Math.abs(g.share));
                if (!a)
                    continue;
                rows.push({
                    ...base,
                    partnerTruckId: t.rowId,
                    partnerTruckSaleId: g.saleId,
                    type: settlement_ledger_repository_1.LEDGER_TYPES.share,
                    date: g.date,
                    treasuryId: null,
                    ...(g.share > 0 ? { credit: a } : { debit: a }),
                    note: `${label} — فاتورة بيع #${g.no}: صافي ربح ${r2(g.profit)} × ${t.percent}%`,
                    createdById: null,
                });
            }
        }
        for (const v of shipping) {
            const a = r2(v.rawAmount);
            if (!v.posted || !(a > 0))
                continue;
            rows.push({
                ...base,
                partnerManifestId: v.rowId,
                type: settlement_ledger_repository_1.LEDGER_TYPES.share,
                date: new Date(v.date),
                treasuryId: null,
                credit: a,
                note: `شحن — عربية ${v.vehicleNo || v.vehicleLabel || `كشف #${v.no}`}${v.clientName ? ` — ${v.clientName}` : ''}`,
                createdById: null,
            });
        }
        await this.ledger.apply(partyId, rows);
    }
    async syncAllFixed() {
        for (const p of await this.ledger.allPartners()) {
            await this.syncLedger(await this.repo.partnerByUid(p.uid));
        }
    }
    async vehicle(partnerUid, invoiceUid, me) {
        const partner = await this.access(partnerUid, me);
        const list = await this.vehicles(partner, true);
        const found = list.find((v) => v.id === invoiceUid);
        if (!found)
            throw new common_1.NotFoundException('هذه العربية غير محددة في التصفية');
        const { rawProfit, rawShare, rawCapital, rawSales, rowId, ...rest } = found;
        return rest;
    }
    async candidates(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        this.requireCapitalBasis(partner);
        const list = await this.vehicles(partner, false);
        return list.map(({ lines, rawProfit, rawShare, rawCapital, rawSales, rowId, ...rest }) => rest);
    }
    requireCapitalBasis(partner) {
        if (partner.shareBasis !== 'CAPITAL') {
            throw new common_1.BadRequestException(`طريقة تصفية «${partner.name}» ليست برأس المال`);
        }
    }
    async selectInvoices(partnerUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        this.requireCapitalBasis(partner);
        const { ids } = await this.scopeProducts(partner);
        const map = await this.repo.sellableInvoiceIdsByUid(dto.invoiceIds, ids);
        const added = await this.repo.selectInvoices(partner.id, [...map.values()]);
        return { ok: true, added, skipped: map.size - added };
    }
    async selectAll(partnerUid, me) {
        const partner = await this.access(partnerUid, me);
        this.requireCapitalBasis(partner);
        const { ids } = await this.scopeProducts(partner);
        const invoices = await this.repo.saleInvoices(ids);
        if (!invoices.length)
            return { ok: true, added: 0, skipped: 0 };
        const added = await this.repo.selectInvoices(partner.id, invoices.map((i) => i.id));
        return { ok: true, added, skipped: invoices.length - added };
    }
    async unselectInvoice(partnerUid, invoiceUid, me) {
        const partner = await this.access(partnerUid, me);
        const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
        return this.repo.unselectInvoice(partner.id, invoiceId);
    }
    async updateVehicle(partnerUid, invoiceUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        if (partner.shareBasis !== 'CAPITAL') {
            throw new common_1.BadRequestException(`طريقة تصفية «${partner.name}» ليست برأس المال`);
        }
        const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
        await this.repo.updateVehicle(partner.id, invoiceId, {
            ...(dto.cartons !== undefined ? { cartons: dto.cartons } : {}),
            ...(dto.note !== undefined ? { note: dto.note || null } : {}),
        });
        return this.vehicle(partnerUid, invoiceUid, me);
    }
    async setItemWeek(partnerUid, invoiceUid, dto, me) {
        const partner = await this.access(partnerUid, me);
        if (!this.usesPriceLists(partner)) {
            throw new common_1.BadRequestException(`لا يوجد مورد محدد لـ «${partner.name}»، لذلك لا توجد فترات تُحدد للأصناف.`);
        }
        const ids = this.requireSuppliersForLists(partner);
        const invoiceId = await this.repo.invoiceIdByUid(invoiceUid);
        const productId = (await this.repo.productIdsByUid([dto.productId])).get(dto.productId);
        let listId = null;
        if (dto.priceListId) {
            const lists = await this.repo.priceLists(ids);
            const target = lists.find((l) => l.uid === dto.priceListId);
            if (!target)
                throw new common_1.NotFoundException('قائمة الأسعار غير موجودة لموردي هذا الاسم');
            listId = target.id;
        }
        return this.repo.setItemWeek(invoiceId, productId, listId);
    }
    async supplierAccount(partner) {
        if (partner.suppliers.length !== 1)
            return null;
        const supplier = partner.suppliers[0].supplier;
        const [deposits, invoices, ledgerBalance] = await Promise.all([
            this.repo.deposits(supplier.id),
            this.repo.supplierInvoices(supplier.id),
            this.balances.partyBalance(supplier.id),
        ]);
        const depositsTotal = deposits.reduce((s, d) => s + d.usdAmount, 0);
        const invoiceRows = invoices.map((inv) => {
            const total = inv.items.reduce((s, it) => s + it.qty * it.price, 0);
            return {
                id: inv.uid,
                no: inv.no,
                date: inv.date,
                net: r2(total - (inv.discount || 0)),
                currency: inv.currency,
                exchangeRate: inv.exchangeRate,
            };
        });
        let invoicesUsd = 0;
        let unconverted = 0;
        for (const inv of invoiceRows) {
            if (inv.currency === 'USD') {
                invoicesUsd += inv.net;
                continue;
            }
            if (inv.exchangeRate && inv.exchangeRate > 0)
                invoicesUsd += inv.net / inv.exchangeRate;
            else
                unconverted += 1;
        }
        return {
            party: { id: supplier.uid, name: supplier.name, currency: 'USD' },
            depositsTotal: r2(depositsTotal),
            invoicesTotal: r2(invoicesUsd),
            balance: r2(depositsTotal - invoicesUsd),
            ledgerBalance: r2(ledgerBalance),
            mixedCurrency: unconverted > 0,
            unconvertedInvoices: unconverted,
            deposits: deposits.map((d) => ({
                id: d.uid,
                date: d.date,
                amount: d.usdAmount,
                depositRate: d.exchangeRate,
                egpValue: r2(d.usdAmount * d.exchangeRate),
                agentName: d.agent?.name ?? null,
                note: d.note,
            })),
            invoices: invoiceRows,
        };
    }
};
exports.SettlementService = SettlementService;
exports.SettlementService = SettlementService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [settlement_repository_1.SettlementRepository,
        settlement_items_repository_1.SettlementItemsRepository,
        settlement_ledger_repository_1.SettlementLedgerRepository,
        balances_service_1.BalancesService,
        settlement_trucks_1.SettlementTrucks,
        settlement_shipping_1.SettlementShipping])
], SettlementService);
//# sourceMappingURL=settlement.service.js.map