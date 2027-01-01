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
exports.BalancesService = void 0;
const common_1 = require("@nestjs/common");
const balances_repository_1 = require("./balances.repository");
let BalancesService = class BalancesService {
    constructor(repo) {
        this.repo = repo;
    }
    partyBalance(partyId) { return this.repo.partyBalance(partyId); }
    partyBalanceMulti(partyIds) { return this.repo.partyBalanceMulti(partyIds); }
    allPartyBalances() { return this.repo.allPartyBalances(); }
    avgExchangeRateByParty() { return this.repo.avgExchangeRateByParty(); }
    treasuryBalance(treasuryId) { return this.repo.treasuryBalance(treasuryId); }
    allTreasuryBalances() { return this.repo.allTreasuryBalances(); }
    stockOf(productId, warehouseId) { return this.repo.stockOf(productId, warehouseId); }
    unitCost(productId, fifo) { return this.repo.unitCost(productId, fifo); }
    saleCosting(productId, fifo) { return this.repo.saleCosting(productId, fifo); }
    usdFifo(before) { return this.repo.usdFifo(before); }
    warehouseStock(warehouseId) { return this.repo.warehouseStock(warehouseId); }
    warehouseValue(warehouseId) { return this.repo.warehouseValue(warehouseId); }
    warehouseValues() { return this.repo.warehouseValues(); }
    totalInventoryValue() { return this.repo.totalInventoryValue(); }
};
exports.BalancesService = BalancesService;
exports.BalancesService = BalancesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [balances_repository_1.BalancesRepository])
], BalancesService);
//# sourceMappingURL=balances.service.js.map