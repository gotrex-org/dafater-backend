"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WarehouseExpensesModule = void 0;
const common_1 = require("@nestjs/common");
const warehouse_expenses_repository_1 = require("./warehouse-expenses.repository");
const warehouse_expenses_service_1 = require("./warehouse-expenses.service");
const warehouse_expenses_controller_1 = require("./warehouse-expenses.controller");
let WarehouseExpensesModule = class WarehouseExpensesModule {
};
exports.WarehouseExpensesModule = WarehouseExpensesModule;
exports.WarehouseExpensesModule = WarehouseExpensesModule = __decorate([
    (0, common_1.Module)({ providers: [warehouse_expenses_repository_1.WarehouseExpensesRepository, warehouse_expenses_service_1.WarehouseExpensesService], controllers: [warehouse_expenses_controller_1.WarehouseExpensesController] })
], WarehouseExpensesModule);
//# sourceMappingURL=warehouse-expenses.module.js.map