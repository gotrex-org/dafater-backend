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
exports.ManifestsController = void 0;
const common_1 = require("@nestjs/common");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const manifests_dto_1 = require("./dto/manifests.dto");
const manifests_service_1 = require("./manifests.service");
let ManifestsController = class ManifestsController {
    constructor(service) {
        this.service = service;
    }
    myManifests(req) {
        const partyId = req.user?.partyId;
        if (!partyId)
            throw new common_1.ForbiddenException('No party linked to this account');
        return this.service.findForParty(partyId);
    }
    findAll(q) {
        return this.service.findAll(q);
    }
    nextNo(clientName) {
        return this.service.peekNextNo(clientName);
    }
    linkedDocs(clientName, manifestId) {
        return this.service.linkedDocs(clientName, manifestId);
    }
    shippingGrid(from, to) {
        return this.service.shippingGrid(from, to);
    }
    addShippingExpense(id, dto, user) {
        return this.service.addShippingExpense(id, dto, user?.intId);
    }
    removeShippingExpense(txId) {
        return this.service.removeShippingExpense(txId);
    }
    shiftPreview(q) {
        return this.service.shiftPreview(q);
    }
    cartonsStatement(from, to) {
        return this.service.cartonsStatement(from, to);
    }
    topupCartons(dto, user) {
        return this.service.topupCartons(dto, user?.intId);
    }
    removeCartonsTopup(txId) {
        return this.service.removeCartonsTopup(txId);
    }
    loadingStatement(from, to) {
        return this.service.loadingStatement(from, to);
    }
    payLoading(dto, user) {
        return this.service.payLoading(dto, user?.intId);
    }
    removeLoadingPayment(txId) {
        return this.service.removeLoadingPayment(txId);
    }
    shipping(id) {
        return this.service.shipping(id);
    }
    assignCharge(id, chargeId, body) {
        return this.service.assignCharge(id, chargeId, body?.assign !== false);
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    create(dto, user) {
        return this.service.create(dto, user?.intId);
    }
    update(id, dto, user) {
        return this.service.update(id, dto, user?.intId);
    }
    remove(id) {
        return this.service.remove(id);
    }
};
exports.ManifestsController = ManifestsController;
__decorate([
    (0, common_1.Get)('my'),
    (0, permissions_decorator_1.Permissions)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "myManifests", null);
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationQueryDto]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('next-no'),
    __param(0, (0, common_1.Query)('clientName')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "nextNo", null);
__decorate([
    (0, common_1.Get)('linked-docs'),
    __param(0, (0, common_1.Query)('clientName')),
    __param(1, (0, common_1.Query)('manifestId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "linkedDocs", null);
__decorate([
    (0, common_1.Get)('shipping-grid'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Query)('from')),
    __param(1, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "shippingGrid", null);
__decorate([
    (0, common_1.Post)(':id/shipping-expense'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, manifests_dto_1.ShippingExpenseDto, Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "addShippingExpense", null);
__decorate([
    (0, common_1.Delete)('shipping-expense/:txId'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Param)('txId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "removeShippingExpense", null);
__decorate([
    (0, common_1.Get)('shift-preview'),
    __param(0, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "shiftPreview", null);
__decorate([
    (0, common_1.Get)('cartons'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Query)('from')),
    __param(1, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "cartonsStatement", null);
__decorate([
    (0, common_1.Post)('cartons/topup'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [manifests_dto_1.CartonsTopupDto, Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "topupCartons", null);
__decorate([
    (0, common_1.Delete)('cartons/topup/:txId'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Param)('txId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "removeCartonsTopup", null);
__decorate([
    (0, common_1.Get)('loading'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Query)('from')),
    __param(1, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "loadingStatement", null);
__decorate([
    (0, common_1.Post)('loading/pay'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [manifests_dto_1.LoadingPaymentDto, Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "payLoading", null);
__decorate([
    (0, common_1.Delete)('loading/pay/:txId'),
    (0, permissions_decorator_1.Permissions)('shipping'),
    __param(0, (0, common_1.Param)('txId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "removeLoadingPayment", null);
__decorate([
    (0, common_1.Get)(':id/shipping'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "shipping", null);
__decorate([
    (0, common_1.Patch)(':id/charges/:chargeId'),
    (0, permissions_decorator_1.Permissions)('manifests.shipping'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('chargeId')),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "assignCharge", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [manifests_dto_1.CreateManifestDto, Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.Permissions)('manifests.create'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, manifests_dto_1.UpdateManifestDto, Object]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, permissions_decorator_1.Permissions)('manifests.delete'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ManifestsController.prototype, "remove", null);
exports.ManifestsController = ManifestsController = __decorate([
    (0, common_1.Controller)('manifests'),
    (0, permissions_decorator_1.Permissions)('manifests'),
    __metadata("design:paramtypes", [manifests_service_1.ManifestsService])
], ManifestsController);
//# sourceMappingURL=manifests.controller.js.map