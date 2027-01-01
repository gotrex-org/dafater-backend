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
exports.DashboardService = void 0;
const common_1 = require("@nestjs/common");
const balances_service_1 = require("../balances/balances.service");
const dashboard_repository_1 = require("./dashboard.repository");
let DashboardService = class DashboardService {
    constructor(repo, balances) {
        this.repo = repo;
        this.balances = balances;
    }
    async stats() {
        const parties = await this.repo.findAllParties();
        const balById = await this.balances.allPartyBalances();
        const rateById = await this.balances.avgExchangeRateByParty();
        let receivable = 0;
        let payable = 0;
        const top = [];
        for (const p of parties) {
            const rawBal = balById[p.id] ?? p.opening;
            const rate = rateById[p.id] || 0;
            const bal = p.currency === 'USD' && rate > 0 ? rawBal * rate : rawBal;
            if (p.role === 'CLIENT' && bal > 0)
                receivable += bal;
            if (p.role === 'SUPPLIER' && bal < 0)
                payable += -bal;
            top.push({ id: p.uid, name: p.name, role: p.role, balance: bal });
        }
        top.sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
        const treasury = await this.balances.allTreasuryBalances();
        const cashByCurrency = treasury.reduce((acc, t) => {
            acc[t.currency] = (acc[t.currency] || 0) + t.balance;
            return acc;
        }, {});
        const warehouses = await this.repo.findAllWarehouses();
        const values = await this.balances.warehouseValues();
        const warehouseValues = warehouses.map((w) => ({ id: w.uid, name: w.name, value: values.get(w.id) ?? 0 }));
        const inventoryValue = warehouseValues.reduce((s, w) => s + w.value, 0);
        return {
            receivable,
            payable,
            cashByCurrency,
            inventoryValue,
            treasury,
            warehouses: warehouseValues,
            topBalances: top.slice(0, 10),
            counts: {
                clients: parties.filter((p) => p.role === 'CLIENT').length,
                suppliers: parties.filter((p) => p.role === 'SUPPLIER').length,
                products: await this.repo.countProducts(),
                invoices: await this.repo.countInvoices(),
            },
        };
    }
};
exports.DashboardService = DashboardService;
exports.DashboardService = DashboardService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [dashboard_repository_1.DashboardRepository,
        balances_service_1.BalancesService])
], DashboardService);
//# sourceMappingURL=dashboard.service.js.map