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
exports.AdjustmentsController = void 0;
const common_1 = require("@nestjs/common");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const adjustments_dto_1 = require("./dto/adjustments.dto");
const adjustments_service_1 = require("./adjustments.service");
let AdjustmentsController = class AdjustmentsController {
    constructor(service) {
        this.service = service;
    }
    findAll(q, warehouseId) {
        return this.service.findAll(q, warehouseId);
    }
    transfer(dto) {
        return this.service.transfer(dto);
    }
    create(dto) {
        return this.service.create(dto);
    }
    remove(id) {
        return this.service.remove(id);
    }
};
exports.AdjustmentsController = AdjustmentsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, common_1.Query)('warehouseId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationQueryDto, String]),
    __metadata("design:returntype", void 0)
], AdjustmentsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)('transfer'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [adjustments_dto_1.TransferStockDto]),
    __metadata("design:returntype", void 0)
], AdjustmentsController.prototype, "transfer", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [adjustments_dto_1.CreateAdjustmentDto]),
    __metadata("design:returntype", void 0)
], AdjustmentsController.prototype, "create", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdjustmentsController.prototype, "remove", null);
exports.AdjustmentsController = AdjustmentsController = __decorate([
    (0, common_1.Controller)('adjustments'),
    (0, permissions_decorator_1.Permissions)('inventory'),
    __metadata("design:paramtypes", [adjustments_service_1.AdjustmentsService])
], AdjustmentsController);
//# sourceMappingURL=adjustments.controller.js.map