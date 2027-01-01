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
exports.ContractorsController = void 0;
const common_1 = require("@nestjs/common");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const contractors_dto_1 = require("./dto/contractors.dto");
const contractors_service_1 = require("./contractors.service");
let ContractorsController = class ContractorsController {
    constructor(service) {
        this.service = service;
    }
    list() {
        return this.service.list();
    }
    create(dto) {
        return this.service.create(dto);
    }
    loadable(q) {
        return this.service.loadable(q.search, q.from, q.to, q.excludeTrip);
    }
    updateTrip(tripId, dto) {
        return this.service.updateTrip(tripId, dto);
    }
    removeTrip(tripId) {
        return this.service.removeTrip(tripId);
    }
    removePayment(txId) {
        return this.service.removePayment(txId);
    }
    statement(id, q) {
        return this.service.statement(id, q);
    }
    update(id, dto) {
        return this.service.update(id, dto);
    }
    remove(id) {
        return this.service.remove(id);
    }
    addTrip(id, dto, user) {
        return this.service.addTrip(id, dto, user?.intId);
    }
    pay(id, dto, user) {
        return this.service.pay(id, dto, user?.intId);
    }
};
exports.ContractorsController = ContractorsController;
__decorate([
    (0, common_1.Get)(),
    (0, permissions_decorator_1.Permissions)('contractors', 'invoices'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.Permissions)('contractors.edit'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [contractors_dto_1.ContractorDto]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)('loadable'),
    (0, permissions_decorator_1.Permissions)('contractors.edit'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [contractors_dto_1.LoadableQueryDto]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "loadable", null);
__decorate([
    (0, common_1.Patch)('trips/:tripId'),
    (0, permissions_decorator_1.Permissions)('contractors.edit'),
    __param(0, (0, common_1.Param)('tripId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, contractors_dto_1.UpdateContractorTripDto]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "updateTrip", null);
__decorate([
    (0, common_1.Delete)('trips/:tripId'),
    (0, permissions_decorator_1.Permissions)('contractors.edit'),
    __param(0, (0, common_1.Param)('tripId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "removeTrip", null);
__decorate([
    (0, common_1.Delete)('payments/:txId'),
    (0, permissions_decorator_1.Permissions)('contractors.pay'),
    __param(0, (0, common_1.Param)('txId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "removePayment", null);
__decorate([
    (0, common_1.Get)(':id'),
    (0, permissions_decorator_1.Permissions)('contractors'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, contractors_dto_1.ContractorStatementQueryDto]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "statement", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.Permissions)('contractors.edit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, contractors_dto_1.UpdateContractorDto]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, permissions_decorator_1.Permissions)('contractors.edit'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':id/trips'),
    (0, permissions_decorator_1.Permissions)('contractors.edit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, contractors_dto_1.ContractorTripDto, Object]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "addTrip", null);
__decorate([
    (0, common_1.Post)(':id/payments'),
    (0, permissions_decorator_1.Permissions)('contractors.pay'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, contractors_dto_1.PayContractorDto, Object]),
    __metadata("design:returntype", void 0)
], ContractorsController.prototype, "pay", null);
exports.ContractorsController = ContractorsController = __decorate([
    (0, common_1.Controller)('contractors'),
    __metadata("design:paramtypes", [contractors_service_1.ContractorsService])
], ContractorsController);
//# sourceMappingURL=contractors.controller.js.map