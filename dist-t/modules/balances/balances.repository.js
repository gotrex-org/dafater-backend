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
exports.BalancesRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const usd_fifo_1 = require("../../common/usd-fifo");
const stock_1 = require("../../common/stock");
const UNIT_COST_CONCURRENCY = 3;
let BalancesRepository = class BalancesRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async partyBalance(partyId) {
        const party = await this.prisma.party.findUnique({ where: { id: partyId } });
        if (!party)
            return 0;
        const agg = await this.prisma.transaction.aggregate({
            where: { partyId },
            _sum: { debit: true, credit: true },
        });
        return (party.opening || 0) + (agg._sum.debit || 0) - (agg._sum.credit || 0);
    }
    async partyBalanceMulti(partyIds) {
        const parties = await this.prisma.party.findMany({ where: { id: { in: partyIds } } });
        const agg = await this.prisma.transaction.aggregate({
            where: { partyId: { in: partyIds } },
            _sum: { debit: true, credit: true },
        });
        const totalOpening = parties.reduce((s, p) => s + (Number(p.opening) || 0), 0);
        return totalOpening + (agg._sum.debit || 0) - (agg._sum.credit || 0);
    }
    async usdFifo(before) {
        const parties = await this.prisma.party.findMany({ where: { currency: 'USD' }, select: { id: true, opening: true } });
        if (!parties.length)
            return (0, usd_fifo_1.computeUsdFifo)([], []);
        const dateWhere = before ? { date: { lt: before } } : {};
        const txs = await this.prisma.transaction.findMany({
            where: { partyId: { in: parties.map((p) => p.id) }, ...dateWhere },
            select: {
                id: true, partyId: true, date: true, createdAt: true, debit: true, credit: true,
                cashIn: true, cashOut: true, exchangeRate: true, invoiceId: true,
            },
        });
        const agentTxs = await this.prisma.dollarAgentTx.findMany({
            where: { type: 'USD_OUT', exchangeRate: { gt: 0 }, ...dateWhere },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
            select: { date: true, exchangeRate: true, txId: true },
        });
        const rateByTx = new Map(agentTxs.filter((a) => a.txId != null).map((a) => [a.txId, a.exchangeRate]));
        return (0, usd_fifo_1.computeUsdFifo)(parties.map((p) => ({ id: p.id, opening: Number(p.opening) || 0 })), txs.map((t) => ({
            ...t, partyId: t.partyId, debit: Number(t.debit) || 0, credit: Number(t.credit) || 0,
            cashIn: Number(t.cashIn) || 0, cashOut: Number(t.cashOut) || 0, exchangeRate: Number(t.exchangeRate) || 0,
            agentRate: rateByTx.get(t.id),
        })), agentTxs.map((a) => ({ date: a.date, rate: a.exchangeRate })));
    }
    async avgExchangeRateByParty() {
        const { byParty } = await this.usdFifo();
        const out = {};
        for (const [pid, v] of byParty) {
            out[pid] = Math.abs(v.usdBalance) > 1e-9 ? v.egpBalance / v.usdBalance : v.lastRate;
        }
        return out;
    }
    async allPartyBalances() {
        const parties = await this.prisma.party.findMany();
        const grouped = await this.prisma.transaction.groupBy({
            by: ['partyId'],
            where: { partyId: { not: null } },
            _sum: { debit: true, credit: true },
        });
        const byId = {};
        for (const p of parties)
            byId[p.id] = p.opening || 0;
        for (const g of grouped) {
            if (g.partyId == null)
                continue;
            byId[g.partyId] = (byId[g.partyId] || 0) + (g._sum.debit || 0) - (g._sum.credit || 0);
        }
        return byId;
    }
    async treasuryBalance(treasuryId) {
        const acc = await this.prisma.treasuryAccount.findUnique({ where: { id: treasuryId } });
        if (!acc)
            return 0;
        const primary = await this.prisma.transaction.aggregate({
            where: { treasuryId },
            _sum: { cashIn: true, cashOut: true },
        });
        const secondary = await this.prisma.transaction.aggregate({
            where: { treasuryId2: treasuryId },
            _sum: { cashIn2: true, cashOut2: true },
        });
        return ((acc.opening || 0) +
            (primary._sum.cashIn || 0) -
            (primary._sum.cashOut || 0) +
            (secondary._sum.cashIn2 || 0) -
            (secondary._sum.cashOut2 || 0));
    }
    async allTreasuryBalances() {
        const accounts = await this.prisma.treasuryAccount.findMany();
        return Promise.all(accounts.map(async (a) => ({ ...a, balance: await this.treasuryBalance(a.id) })));
    }
    async stockOf(productId, warehouseId) {
        return (0, stock_1.computeStock)(this.prisma, productId, warehouseId);
    }
    async purchaseCosts(productId, fifo) {
        const items = await this.prisma.invoiceItem.findMany({
            where: { productId, qty: { gt: 0 }, invoice: { kind: 'PURCHASE', fake: false } },
            orderBy: [{ invoice: { date: 'desc' } }, { invoiceId: 'desc' }],
            select: { qty: true, price: true, freight: true, tea: true, commission: true, invoice: { select: { id: true, date: true, currency: true } } },
        });
        if (!items.length)
            return [];
        const byInvoice = new Map();
        for (const it of items) {
            const g = byInvoice.get(it.invoice.id) ?? { date: it.invoice.date, currency: it.invoice.currency, qty: 0, goods: 0, extras: 0 };
            if (it.price > 0)
                g.qty += it.qty;
            g.goods += it.qty * it.price;
            g.extras += (it.freight || 0) + (it.tea || 0) + (it.commission || 0);
            byInvoice.set(it.invoice.id, g);
        }
        const invs = await this.prisma.invoice.findMany({
            where: { id: { in: [...byInvoice.keys()] } },
            select: { id: true, discount: true, items: { select: { qty: true, price: true, product: { select: { service: true } } } } },
        });
        const discFactor = new Map();
        for (const inv of invs) {
            const goodsTotal = inv.items.filter((it) => !it.product.service).reduce((s, it) => s + it.qty * it.price, 0);
            const disc = Math.min(inv.discount || 0, goodsTotal);
            discFactor.set(inv.id, goodsTotal > 0 && disc > 0 ? 1 - disc / goodsTotal : 1);
        }
        const [dues, linked, goodsShares] = await Promise.all([
            this.prisma.transaction.findMany({
                where: { type: 'مستحق تصفية', partnerItem: { is: { productId, invoiceId: { in: [...byInvoice.keys()] } } } },
                select: { credit: true, debit: true, partnerItem: { select: { invoiceId: true } } },
            }),
            this.prisma.transaction.findMany({
                where: { freightProductId: productId, freightInvoiceId: { in: [...byInvoice.keys()] } },
                select: { cashOut: true, cashIn: true, credit: true, debit: true, type: true, freightInvoiceId: true },
            }),
            this.prisma.goodsCostShare.findMany({
                where: { productId, invoiceId: { in: [...byInvoice.keys()] } },
                select: { fraction: true, invoiceId: true, transaction: { select: { cashOut: true, cashIn: true } } },
            }),
        ]);
        const added = new Map();
        const add = (id, v) => { if (id != null)
            added.set(id, (added.get(id) ?? 0) + v); };
        for (const t of dues)
            add(t.partnerItem?.invoiceId, (t.credit || 0) - (t.debit || 0));
        for (const t of linked) {
            add(t.freightInvoiceId, t.type === 'ناولون مقاول' ? (t.credit || 0) - (t.debit || 0) : (t.cashOut || 0) - (t.cashIn || 0));
        }
        for (const s of goodsShares)
            add(s.invoiceId, ((s.transaction.cashOut || 0) - (s.transaction.cashIn || 0)) * s.fraction);
        const out = [];
        for (const [id, g] of byInvoice) {
            if (g.qty <= 0)
                continue;
            let rate = 1;
            if (g.currency === 'USD') {
                fifo ??= await this.usdFifo();
                const f = fifo.byInvoice.get(id);
                if (!f || f.usd <= 0 || f.pricedUsd <= 0)
                    continue;
                rate = f.rate;
            }
            out.push({ id, date: g.date, unit: (g.goods * (discFactor.get(id) ?? 1) * rate + g.extras + (added.get(id) ?? 0)) / g.qty });
        }
        return out;
    }
    async unitCost(productId, fifo) {
        const { avg } = await this.saleCosting(productId, fifo);
        if (avg != null)
            return avg;
        const p = await this.prisma.product.findUnique({ where: { id: productId }, select: { price: true } });
        return p?.price && p.price > 0 ? p.price : 0;
    }
    async saleCosting(productId, fifo) {
        const costs = await this.purchaseCosts(productId, fifo);
        const unitOf = new Map(costs.map((c) => [c.id, c.unit]));
        const firstAfter = (d) => {
            let found = null;
            for (const c of costs) {
                if (c.date > d)
                    found = c.unit;
                else
                    break;
            }
            return found;
        };
        const [items, returns, adjustments, loans] = await Promise.all([
            this.prisma.invoiceItem.findMany({
                where: { productId, invoice: { fake: false, pending: false } },
                select: { id: true, qty: true, price: true, invoice: { select: { id: true, kind: true, date: true } } },
            }),
            this.prisma.returnItem.findMany({
                where: { productId },
                select: { qty: true, return: { select: { kind: true, date: true } } },
            }),
            this.prisma.adjustment.findMany({ where: { productId }, select: { qty: true, date: true } }),
            this.prisma.loan.findMany({ where: { productId }, select: { qty: true, returnedQty: true, date: true, returnDate: true, returns: { where: { returnType: 'GOODS' }, select: { qty: true, date: true } } } }),
        ]);
        const events = [];
        for (const it of items) {
            if (it.invoice.kind === 'PURCHASE')
                events.push({ at: it.invoice.date, qty: it.qty, purchaseInvoiceId: it.invoice.id, free: !(it.price > 0) });
            else
                events.push({ at: it.invoice.date, qty: -it.qty, saleItemId: it.id });
        }
        for (const it of returns)
            events.push({ at: it.return.date, qty: it.return.kind === 'SALE' ? it.qty : -it.qty });
        for (const a of adjustments)
            events.push({ at: a.date, qty: a.qty });
        for (const l of loans) {
            events.push({ at: l.date, qty: -l.qty });
            let detailed = 0;
            for (const r of l.returns) {
                detailed += r.qty;
                events.push({ at: r.date, qty: r.qty });
            }
            const legacy = (l.returnedQty ?? 0) - detailed;
            if (legacy > 1e-9)
                events.push({ at: l.returnDate ?? l.date, qty: legacy });
        }
        events.sort((a, b) => a.at.getTime() - b.at.getTime() || b.qty - a.qty);
        const lines = new Map();
        const history = [];
        const layers = [];
        let deficit = 0;
        let lastUnit = null;
        let lastOut = null;
        const current = () => {
            let q = 0;
            let v = 0;
            for (const l of layers)
                if (l.unit != null) {
                    q += l.qty;
                    v += l.qty * l.unit;
                }
            return q > 0 ? v / q : lastUnit;
        };
        const take = (want, at) => {
            let qty = 0;
            let cost = 0;
            let pending = 0;
            while (want > 1e-9 && layers.length) {
                const l = layers[0];
                const q = Math.min(want, l.qty);
                const u = l.unit ?? firstAfter(at);
                if (u == null)
                    pending += q;
                else {
                    qty += q;
                    cost += q * u;
                    lastOut = u;
                }
                l.qty -= q;
                want -= q;
                if (l.qty <= 1e-9)
                    layers.shift();
            }
            return { qty, cost, pending, short: Math.max(0, want) };
        };
        for (const e of events) {
            if (e.saleItemId != null) {
                const r = take(-e.qty, e.at);
                const shortUnit = firstAfter(e.at);
                if (r.short > 0)
                    deficit += r.short;
                lines.set(e.saleItemId, {
                    qty: r.qty + (shortUnit == null ? 0 : r.short),
                    cost: r.cost + r.short * (shortUnit ?? 0),
                    pendingQty: r.pending + (shortUnit == null ? r.short : 0),
                });
            }
            else if (e.purchaseInvoiceId != null && e.qty > 0) {
                const unit = e.free ? 0 : unitOf.get(e.purchaseInvoiceId) ?? current();
                if (unit != null && !e.free)
                    lastUnit = unit;
                const cover = Math.min(deficit, e.qty);
                deficit -= cover;
                if (e.qty - cover > 0)
                    layers.push({ qty: e.qty - cover, unit });
            }
            else if (e.qty > 0) {
                const cover = Math.min(deficit, e.qty);
                deficit -= cover;
                if (e.qty - cover > 0)
                    layers.unshift({ qty: e.qty - cover, unit: lastOut ?? current() });
            }
            else if (e.qty < 0) {
                const r = take(-e.qty, e.at);
                deficit += r.short;
            }
            history.push({ at: e.at, avg: current() });
        }
        const avg = current();
        const costAt = (d) => {
            let v = null;
            for (const h of history) {
                if (h.at <= d)
                    v = h.avg;
                else
                    break;
            }
            return v ?? firstAfter(d);
        };
        const avgBefore = (d) => {
            let v = null;
            for (const h of history) {
                if (h.at < d)
                    v = h.avg;
                else
                    break;
            }
            return v;
        };
        return { lines, costAt, avg, avgBefore, hasPurchases: costs.length > 0 };
    }
    async stockMap() {
        const [items, rets, adjs, loans] = await Promise.all([
            this.prisma.invoiceItem.findMany({
                where: { invoice: { fake: false, pending: false } },
                select: { productId: true, qty: true, invoice: { select: { kind: true, warehouseId: true } } },
            }),
            this.prisma.returnItem.findMany({ select: { productId: true, qty: true, return: { select: { kind: true, warehouseId: true } } } }),
            this.prisma.adjustment.findMany({ select: { productId: true, warehouseId: true, qty: true } }),
            this.prisma.loan.findMany({ select: { productId: true, warehouseId: true, qty: true, returnedQty: true } }),
        ]);
        const qty = new Map();
        const add = (pid, wid, q) => { const k = `${pid}:${wid}`; qty.set(k, (qty.get(k) ?? 0) + q); };
        for (const it of items)
            add(it.productId, it.invoice.warehouseId, it.invoice.kind === 'PURCHASE' ? it.qty : -it.qty);
        for (const it of rets)
            add(it.productId, it.return.warehouseId, it.return.kind === 'SALE' ? it.qty : -it.qty);
        for (const a of adjs)
            add(a.productId, a.warehouseId, a.qty);
        for (const l of loans)
            add(l.productId, l.warehouseId, (l.returnedQty ?? 0) - l.qty);
        return qty;
    }
    async unitCosts(productIds, fifo) {
        fifo ??= await this.usdFifo();
        const out = new Map();
        const queue = [...new Set(productIds)];
        const worker = async () => {
            for (let id = queue.shift(); id !== undefined; id = queue.shift())
                out.set(id, await this.unitCost(id, fifo));
        };
        await Promise.all(Array.from({ length: Math.min(UNIT_COST_CONCURRENCY, queue.length) }, worker));
        return out;
    }
    async warehouseStock(warehouseId) {
        const [products, stock] = await Promise.all([
            this.prisma.product.findMany({ where: { service: false }, orderBy: { id: 'asc' } }),
            this.stockMap(),
        ]);
        const costs = await this.unitCosts(products.map((p) => p.id));
        return products.map((p) => {
            const qty = stock.get(`${p.id}:${warehouseId}`) ?? 0;
            const cost = costs.get(p.id) ?? 0;
            return {
                productId: p.uid, name: p.name, unit: p.unit, qty, cost, value: qty > 0 ? qty * cost : 0,
                purchasePrice: p.purchasePrice, salePrice: p.salePrice,
            };
        });
    }
    async warehouseValues() {
        const [products, stock] = await Promise.all([
            this.prisma.product.findMany({ where: { service: false }, select: { id: true } }),
            this.stockMap(),
        ]);
        const goods = new Set(products.map((p) => p.id));
        const positive = [];
        for (const [k, q] of stock) {
            const [pid, wid] = k.split(':').map(Number);
            if (q > 0 && goods.has(pid))
                positive.push([pid, wid, q]);
        }
        const costs = await this.unitCosts(positive.map(([pid]) => pid));
        const byWh = new Map();
        for (const [pid, wid, q] of positive)
            byWh.set(wid, (byWh.get(wid) ?? 0) + q * (costs.get(pid) ?? 0));
        return byWh;
    }
    async warehouseValue(warehouseId) {
        return (await this.warehouseValues()).get(warehouseId) ?? 0;
    }
    async totalInventoryValue() {
        let total = 0;
        for (const v of (await this.warehouseValues()).values())
            total += v;
        return total;
    }
};
exports.BalancesRepository = BalancesRepository;
exports.BalancesRepository = BalancesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], BalancesRepository);
//# sourceMappingURL=balances.repository.js.map