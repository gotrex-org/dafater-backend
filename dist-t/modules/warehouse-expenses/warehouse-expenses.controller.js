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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WarehouseExpensesController = void 0;
const common_1 = require("@nestjs/common");
const primary_guard_1 = require("../../auth/guards/primary.guard");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const warehouse_expenses_dto_1 = require("./dto/warehouse-expenses.dto");
const warehouse_expenses_service_1 = require("./warehouse-expenses.service");
let WarehouseExpensesController = class WarehouseExpensesController {
    constructor(service) {
        this.service = service;
    }
    listSchedules() {
        return this.service.listSchedules();
    }
    createSchedule(dto) {
        return this.service.createSchedule(dto);
    }
    removeSchedule(id) {
        return this.service.removeSchedule(id);
    }
    listDues() {
        return this.service.listDues();
    }
    dueCount() {
        return this.service.dueCount();
    }
    payDue(id, dto, user) {
        return this.service.payDue(id, dto.treasuryId, user?.intId);
    }
};
exports.WarehouseExpensesController = WarehouseExpensesController;
__decorate([
    (0, common_1.Get)('schedules'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WarehouseExpensesController.prototype, "listSchedules", null);
__decorate([
    (0, common_1.Post)('schedules'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [warehouse_expenses_dto_1.CreateWarehouseScheduleDto]),
    __metadata("design:returntype", void 0)
], WarehouseExpensesController.prototype, "createSchedule", null);
__decorate([
    (0, common_1.Delete)('schedules/:id'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WarehouseExpensesController.prototype, "removeSchedule", null);
__decorate([
    (0, common_1.Get)('dues'),
    (0, permissions_decorator_1.Permissions)('entry.expense'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WarehouseExpensesController.prototype, "listDues", null);
__decorate([
    (0, common_1.Get)('dues/count'),
    (0, permissions_decorator_1.Permissions)('entry.expense'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WarehouseExpensesController.prototype, "dueCount", null);
__decorate([
    (0, common_1.Post)('dues/:id/pay'),
    (0, permissions_decorator_1.Permissions)('entry.expense'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, warehouse_expenses_dto_1.PayDueDto, Object]),
    __metadata("design:returntype", void 0)
], WarehouseExpensesController.prototype, "payDue", null);
exports.WarehouseExpensesController = WarehouseExpensesController = __decorate([
    (0, common_1.Controller)('warehouse-expenses'),
    __metadata("design:paramtypes", [warehouse_expenses_service_1.WarehouseExpensesService])
], WarehouseExpensesController);
//# sourceMappingURL=warehouse-expenses.controller.js.map