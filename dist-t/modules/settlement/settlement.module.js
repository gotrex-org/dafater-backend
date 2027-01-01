"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SettlementModule = void 0;
const common_1 = require("@nestjs/common");
const settlement_controller_1 = require("./settlement.controller");
const settlement_repository_1 = require("./settlement.repository");
const settlement_items_repository_1 = require("./settlement-items.repository");
const settlement_ledger_repository_1 = require("./settlement-ledger.repository");
const settlement_service_1 = require("./settlement.service");
const settlement_trucks_1 = require("./settlement-trucks");
const settlement_shipping_1 = require("./settlement-shipping");
let SettlementModule = class SettlementModule {
};
exports.SettlementModule = SettlementModule;
exports.SettlementModule = SettlementModule = __decorate([
    (0, common_1.Module)({
        providers: [settlement_repository_1.SettlementRepository, settlement_items_repository_1.SettlementItemsRepository, settlement_ledger_repository_1.SettlementLedgerRepository, settlement_trucks_1.SettlementTrucks, settlement_shipping_1.SettlementShipping, settlement_service_1.SettlementService],
        exports: [settlement_service_1.SettlementService],
        controllers: [settlement_controller_1.SettlementController],
    })
], SettlementModule);
//# sourceMappingURL=settlement.module.js.map