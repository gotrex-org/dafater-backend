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
exports.ClearanceController = void 0;
const common_1 = require("@nestjs/common");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const clearance_dto_1 = require("./dto/clearance.dto");
const clearance_service_1 = require("./clearance.service");
let ClearanceController = class ClearanceController {
    constructor(service) {
        this.service = service;
    }
    agents(q) {
        return this.service.agents(q.archived === '1');
    }
    createAgent(dto) {
        return this.service.createAgent(dto);
    }
    updateAgent(id, dto) {
        return this.service.updateAgent(id, dto);
    }
    archiveAgent(id, dto) {
        return this.service.archiveAgent(id, dto.archived);
    }
    deleteAgent(id) {
        return this.service.deleteAgent(id);
    }
    statement(id, q) {
        return this.service.statement(id, q);
    }
    list(q) {
        return this.service.list(q);
    }
    addExpense(dto, user) {
        return this.service.addExpense(dto, user?.intId);
    }
    addCashExpense(dto, user) {
        return this.service.addCashExpense(dto, user?.intId);
    }
    pay(dto, user) {
        return this.service.pay(dto, user?.intId);
    }
    update(id, dto) {
        return this.service.updateMovement(id, dto);
    }
    remove(id) {
        return this.service.remove(id);
    }
};
exports.ClearanceController = ClearanceController;
__decorate([
    (0, common_1.Get)('agents'),
    (0, permissions_decorator_1.Permissions)('clearance', 'manifests'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [clearance_dto_1.ClearanceAgentsQueryDto]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "agents", null);
__decorate([
    (0, common_1.Post)('agents'),
    (0, permissions_decorator_1.Permissions)('clearance.offices'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [clearance_dto_1.ClearanceAgentDto]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "createAgent", null);
__decorate([
    (0, common_1.Patch)('agents/:id'),
    (0, permissions_decorator_1.Permissions)('clearance.offices'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, clearance_dto_1.UpdateClearanceAgentDto]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "updateAgent", null);
__decorate([
    (0, common_1.Patch)('agents/:id/archive'),
    (0, permissions_decorator_1.Permissions)('clearance.offices'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, clearance_dto_1.ArchiveClearanceAgentDto]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "archiveAgent", null);
__decorate([
    (0, common_1.Delete)('agents/:id'),
    (0, permissions_decorator_1.Permissions)('clearance.offices'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "deleteAgent", null);
__decorate([
    (0, common_1.Get)('agents/:id/statement'),
    (0, permissions_decorator_1.Permissions)('clearance'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, clearance_dto_1.ClearanceQueryDto]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "statement", null);
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.Permissions)('clearance'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [clearance_dto_1.ClearanceQueryDto]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('expense'),
    (0, permissions_decorator_1.Permissions)('clearance.expense', 'manifests.shipping', 'shipping'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [clearance_dto_1.AddClearanceExpenseDto, Object]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "addExpense", null);
__decorate([
    (0, common_1.Post)('cash-expense'),
    (0, permissions_decorator_1.Permissions)('clearance.expense', 'manifests.shipping'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [clearance_dto_1.AddCashClearanceDto, Object]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "addCashExpense", null);
__decorate([
    (0, common_1.Post)('pay'),
    (0, permissions_decorator_1.Permissions)('clearance.pay'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [clearance_dto_1.PayClearanceAgentDto, Object]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "pay", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.Permissions)('clearance.edit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, clearance_dto_1.UpdateClearanceMovementDto]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, permissions_decorator_1.Permissions)('clearance.delete'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ClearanceController.prototype, "remove", null);
exports.ClearanceController = ClearanceController = __decorate([
    (0, common_1.Controller)('clearance'),
    __metadata("design:paramtypes", [clearance_service_1.ClearanceService])
], ClearanceController);
//# sourceMappingURL=clearance.controller.js.map