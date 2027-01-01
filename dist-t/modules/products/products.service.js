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
exports.ProductsService = void 0;
const common_1 = require("@nestjs/common");
const products_repository_1 = require("./products.repository");
const balances_service_1 = require("../balances/balances.service");
const delete_mode_1 = require("../../common/delete-mode");
const usd_fifo_1 = require("../../common/usd-fifo");
let ProductsService = class ProductsService {
    constructor(repo, balances) {
        this.repo = repo;
        this.balances = balances;
    }
    catalog() { return this.repo.catalog(); }
    findAll(q) { return this.repo.findAll(q); }
    findOne(id) { return this.repo.findOne(id); }
    lastPrices(kind) { return this.repo.lastPrices(kind); }
    async stock(uid) {
        const product = await this.repo.findByUid(uid);
        if (!product)
            throw new common_1.NotFoundException('Product not found');
        return { onHand: await this.balances.stockOf(product.id) };
    }
    async movements(uid) {
        const result = await this.repo.movements(uid);
        if (!result || Array.isArray(result))
            return [];
        const { items, dealItems, returnItems, adjustments, loans, rates } = result;
        const needsFifo = items.some((it) => it.invoice.currency === 'USD' && it.invoice.kind === 'PURCHASE')
            || dealItems.some((it) => it.deal.supplier?.currency === 'USD');
        const fifo = needsFifo ? await this.balances.usdFifo() : null;
        const atRate = (amount, currency, date) => {
            if (currency !== 'USD')
                return amount;
            const r = (0, usd_fifo_1.rateAtDate)(rates, date);
            return r ? amount * r : null;
        };
        const rows = [];
        for (const it of items) {
            const inv = it.invoice;
            const isBuy = inv.kind === 'PURCHASE';
            let priceEgp = it.price;
            if (inv.currency === 'USD') {
                if (isBuy) {
                    const f = fifo?.byInvoice.get(inv.id);
                    priceEgp = f && f.pricedUsd > 0 && f.rate > 0 ? it.price * f.rate : null;
                }
                else
                    priceEgp = atRate(it.price, 'USD', inv.date);
            }
            rows.push({
                id: it.uid, date: inv.date, kind: inv.kind, party: inv.party?.name ?? null, warehouse: inv.warehouse?.name ?? null,
                no: inv.no, qty: it.qty, price: it.price, currency: inv.currency, priceEgp,
                delta: inv.fake ? 0 : isBuy ? it.qty : -it.qty, balance: null, fake: !!inv.fake,
            });
        }
        for (const it of dealItems) {
            const d = it.deal;
            let buyEgp = it.buyPrice ?? null;
            if (buyEgp != null && d.supplier?.currency === 'USD') {
                const legs = d.transactions.map((t) => fifo?.byTx.get(t.id));
                const priced = legs.reduce((s, l) => s + (l?.pricedUsd ?? 0), 0);
                const unpriced = legs.some((l) => (l?.unpricedUsd ?? 0) > 1e-9);
                buyEgp = !unpriced && priced > 0 ? buyEgp * (legs.reduce((s, l) => s + (l?.egp ?? 0), 0) / priced) : null;
            }
            rows.push({ id: `${it.uid}-b`, date: d.date, kind: 'PURCHASE', party: d.supplier?.name ?? null, warehouse: 'بيع خارجي', no: d.no, qty: it.qty, price: it.buyPrice ?? null, currency: d.supplier?.currency ?? 'EGP', priceEgp: buyEgp, delta: 0, balance: null }, { id: `${it.uid}-s`, date: d.date, kind: 'SALE', party: d.client?.name ?? null, warehouse: 'بيع خارجي', no: d.no, qty: it.qty, price: it.price, currency: d.client?.currency ?? 'EGP', priceEgp: atRate(it.price, d.client?.currency, d.date), delta: 0, balance: null });
        }
        for (const it of returnItems) {
            const r = it.return;
            const cur = r.party?.currency ?? 'EGP';
            rows.push({
                id: it.uid, date: r.date, kind: r.kind === 'SALE' ? 'SALE_RETURN' : 'PURCHASE_RETURN',
                party: r.party?.name ?? null, warehouse: r.warehouse?.name ?? null, no: r.no,
                qty: it.qty, price: it.price, currency: cur, priceEgp: atRate(it.price, cur, r.date),
                delta: r.kind === 'SALE' ? it.qty : -it.qty, balance: null,
            });
        }
        for (const a of adjustments) {
            rows.push({
                id: a.uid, date: a.date, kind: a.qty >= 0 ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT', party: a.note ?? null, warehouse: a.warehouse?.name ?? null, no: '',
                qty: Math.abs(a.qty), price: null, currency: 'EGP', priceEgp: null, delta: a.qty, balance: null,
            });
        }
        for (const l of loans) {
            const who = l.party?.name ?? l.borrowerName ?? null;
            rows.push({
                id: l.uid, date: l.date, kind: 'LOAN', party: who, warehouse: l.warehouse?.name ?? null, no: '',
                qty: l.qty, price: null, currency: 'EGP', priceEgp: null, delta: -l.qty, balance: null,
            });
            let detailed = 0;
            for (const ret of l.returns) {
                detailed += ret.qty;
                rows.push({
                    id: ret.uid, date: ret.date, kind: 'LOAN_RETURN', party: who, warehouse: l.warehouse?.name ?? null, no: '',
                    qty: ret.qty, price: null, currency: 'EGP', priceEgp: null, delta: ret.qty, balance: null,
                });
            }
            const legacy = (l.returnedQty ?? 0) - detailed;
            if (legacy > 1e-9) {
                rows.push({
                    id: `${l.uid}-r`, date: l.returnDate ?? l.date, kind: 'LOAN_RETURN', party: who, warehouse: l.warehouse?.name ?? null, no: '',
                    qty: legacy, price: null, currency: 'EGP', priceEgp: null, delta: legacy, balance: null,
                });
            }
        }
        rows.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime() || b.delta - a.delta);
        let balance = 0;
        for (const r of rows) {
            balance += r.delta;
            r.balance = r.warehouse === 'بيع خارجي' || r.fake ? null : balance;
        }
        return rows.reverse().map(({ delta: _d, ...r }) => r);
    }
    async merge(dto) {
        const sourceUids = [...new Set(dto.sourceIds)].filter((u) => u !== dto.targetId);
        if (!sourceUids.length)
            throw new common_1.BadRequestException('اختر صنفاً واحداً على الأقل غير الصنف الأساسي');
        const target = await this.repo.findOne(dto.targetId);
        if (!target)
            throw new common_1.NotFoundException('الصنف الأساسي غير موجود');
        const sources = await Promise.all(sourceUids.map((u) => this.repo.findOne(u)));
        if (sources.some((s) => !s))
            throw new common_1.NotFoundException('أحد الأصناف المختارة غير موجود');
        const mixed = sources.find((s) => s.service !== target.service);
        if (mixed) {
            throw new common_1.BadRequestException(`لا يمكن دمج «${mixed.name}» مع «${target.name}»: أحدهما خدمي والآخر مخزني`);
        }
        return this.repo.merge(target.id, sources.map((s) => s.id));
    }
    create(dto) { return this.repo.create(dto); }
    update(id, dto) { return this.repo.update(id, dto); }
    async remove(id, mode) {
        const prod = await this.repo.findByUid(id);
        if (!prod)
            throw new common_1.NotFoundException('Product not found');
        const [hard, soft] = await Promise.all([
            this.repo.countHardBlockers(prod.id),
            this.repo.countCascadeEligible(prod.id),
        ]);
        const related = hard + soft;
        if (related === 0)
            return this.repo.removeCascade(prod.id);
        if (mode === 'archive')
            return this.repo.archive(prod.id);
        if (mode === 'cascade') {
            if (hard > 0)
                throw new common_1.ConflictException((0, delete_mode_1.deleteConflict)(`الصنف «${prod.name}»`, related, false));
            return this.repo.removeCascade(prod.id);
        }
        throw new common_1.ConflictException((0, delete_mode_1.deleteConflict)(`الصنف «${prod.name}»`, related, hard === 0));
    }
};
exports.ProductsService = ProductsService;
exports.ProductsService = ProductsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [products_repository_1.ProductsRepository, balances_service_1.BalancesService])
], ProductsService);
//# sourceMappingURL=products.service.js.map