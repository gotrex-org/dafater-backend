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
exports.SettlementController = void 0;
const common_1 = require("@nestjs/common");
const admin_decorator_1 = require("../../common/decorators/admin.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const settlement_service_1 = require("./settlement.service");
const settlement_viewer_guard_1 = require("./settlement-viewer.guard");
const settlement_dto_1 = require("./dto/settlement.dto");
let SettlementController = class SettlementController {
    constructor(service) {
        this.service = service;
    }
    report() {
        return this.service.report();
    }
    partners(me) {
        return this.service.partners(me);
    }
    createPartner(dto) {
        return this.service.createPartner(dto);
    }
    updatePartner(id, dto) {
        return this.service.updatePartner(id, dto);
    }
    deletePartner(id) {
        return this.service.deletePartner(id);
    }
    priceLists(partnerId, me) {
        return this.service.priceLists(partnerId, me);
    }
    products(partnerId, me, supplierId) {
        return this.service.products(partnerId, me, supplierId);
    }
    createPriceList(partnerId, dto, me) {
        return this.service.createPriceList(partnerId, dto, me);
    }
    updatePriceList(partnerId, id, dto, me) {
        return this.service.updatePriceList(partnerId, id, dto, me);
    }
    capital(partnerId, me) {
        return this.service.capital(partnerId, me);
    }
    addCapital(partnerId, dto, me) {
        return this.service.addCapitalMovement(partnerId, dto, me);
    }
    deleteCapital(partnerId, id, me) {
        return this.service.deleteCapitalMovement(partnerId, id, me);
    }
    fixed(partnerId, me) {
        return this.service.fixedList(partnerId, me);
    }
    searchItems(partnerId, me, q, from, to) {
        return this.service.searchItems(partnerId, q, from, to, me);
    }
    addItems(partnerId, dto, me) {
        return this.service.addItems(partnerId, dto, me);
    }
    removeItem(partnerId, itemId, me) {
        return this.service.removeItem(partnerId, itemId, me);
    }
    setItemQty(partnerId, itemId, dto, me) {
        return this.service.setItemQty(partnerId, itemId, dto.qty, me);
    }
    setItemRate(partnerId, itemId, dto, me) {
        return this.service.setItemRate(partnerId, itemId, dto, me);
    }
    editPosted(partnerId, itemId, dto, me) {
        return this.service.editPosted(partnerId, itemId, dto, me);
    }
    post(partnerId, dto, me) {
        return this.service.postItems(partnerId, dto, me);
    }
    posting(partnerId, id, me) {
        return this.service.postingDetail(partnerId, id, me);
    }
    deletePosting(partnerId, id, me) {
        return this.service.deletePosting(partnerId, id, me);
    }
    statement(partnerId, me) {
        return this.service.statement(partnerId, me);
    }
    payments(partnerId, me) {
        return this.service.payments(partnerId, me);
    }
    addPayment(partnerId, dto, me) {
        return this.service.addPayment(partnerId, dto, me);
    }
    deletePayment(partnerId, id, me) {
        return this.service.deletePayment(partnerId, id, me);
    }
    overview(partnerId, me) {
        return this.service.overview(partnerId, me);
    }
    candidates(partnerId, me) {
        return this.service.candidates(partnerId, me);
    }
    vehicle(partnerId, invoiceId, me) {
        return this.service.vehicle(partnerId, invoiceId, me);
    }
    select(partnerId, dto, me) {
        return this.service.selectInvoices(partnerId, dto, me);
    }
    selectAll(partnerId, me) {
        return this.service.selectAll(partnerId, me);
    }
    updateVehicle(partnerId, invoiceId, dto, me) {
        return this.service.updateVehicle(partnerId, invoiceId, dto, me);
    }
    unselect(partnerId, invoiceId, me) {
        return this.service.unselectInvoice(partnerId, invoiceId, me);
    }
    truckCandidates(partnerId, me) {
        return this.service.truckCandidates(partnerId, me);
    }
    truck(partnerId, invoiceId, me) {
        return this.service.truck(partnerId, invoiceId, me);
    }
    addTrucks(partnerId, dto, me) {
        return this.service.addTrucks(partnerId, dto, me);
    }
    removeTruck(partnerId, invoiceId, me) {
        return this.service.removeTruck(partnerId, invoiceId, me);
    }
    setShippingAmount(partnerId, manifestId, dto, me) {
        return this.service.setShippingAmount(partnerId, manifestId, dto, me);
    }
    shippingCandidates(partnerId, me) {
        return this.service.shippingCandidates(partnerId, me);
    }
    addShipping(partnerId, dto, me) {
        return this.service.addShipping(partnerId, dto, me);
    }
    removeShipping(partnerId, manifestId, me) {
        return this.service.removeShipping(partnerId, manifestId, me);
    }
    setItemWeek(partnerId, invoiceId, dto, me) {
        return this.service.setItemWeek(partnerId, invoiceId, dto, me);
    }
};
exports.SettlementController = SettlementController;
__decorate([
    (0, common_1.Get)('report'),
    (0, admin_decorator_1.AdminOnly)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "report", null);
__decorate([
    (0, common_1.Get)('partners'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "partners", null);
__decorate([
    (0, common_1.Post)('partners'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [settlement_dto_1.CreatePartnerDto]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "createPartner", null);
__decorate([
    (0, common_1.Patch)('partners/:id'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.PartnerUpsertDto]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "updatePartner", null);
__decorate([
    (0, common_1.Delete)('partners/:id'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "deletePartner", null);
__decorate([
    (0, common_1.Get)(':partnerId/price-lists'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "priceLists", null);
__decorate([
    (0, common_1.Get)(':partnerId/products'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Query)('supplierId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "products", null);
__decorate([
    (0, common_1.Post)(':partnerId/price-lists'),
    (0, permissions_decorator_1.Permissions)('settlement.prices'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.CreatePriceListDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "createPriceList", null);
__decorate([
    (0, common_1.Patch)(':partnerId/price-lists/:id'),
    (0, permissions_decorator_1.Permissions)('settlement.prices'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, settlement_dto_1.UpdatePriceListDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "updatePriceList", null);
__decorate([
    (0, common_1.Get)(':partnerId/capital'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "capital", null);
__decorate([
    (0, common_1.Post)(':partnerId/capital'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.CapitalMovementDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "addCapital", null);
__decorate([
    (0, common_1.Delete)(':partnerId/capital/:id'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "deleteCapital", null);
__decorate([
    (0, common_1.Get)(':partnerId/fixed'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "fixed", null);
__decorate([
    (0, common_1.Get)(':partnerId/items/search'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Query)('q')),
    __param(3, (0, common_1.Query)('from')),
    __param(4, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, String, String]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "searchItems", null);
__decorate([
    (0, common_1.Post)(':partnerId/items'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.SelectItemsDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "addItems", null);
__decorate([
    (0, common_1.Delete)(':partnerId/items/:itemId'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('itemId')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "removeItem", null);
__decorate([
    (0, common_1.Put)(':partnerId/items/:itemId/qty'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('itemId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, settlement_dto_1.ItemQtyDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "setItemQty", null);
__decorate([
    (0, common_1.Put)(':partnerId/items/:itemId/rate'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('itemId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, settlement_dto_1.FixedRateDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "setItemRate", null);
__decorate([
    (0, common_1.Put)(':partnerId/items/:itemId/posted'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('itemId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, settlement_dto_1.PostedItemDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "editPosted", null);
__decorate([
    (0, common_1.Post)(':partnerId/postings'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.PostItemsDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "post", null);
__decorate([
    (0, common_1.Get)(':partnerId/postings/:id'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "posting", null);
__decorate([
    (0, common_1.Delete)(':partnerId/postings/:id'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "deletePosting", null);
__decorate([
    (0, common_1.Get)(':partnerId/statement'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "statement", null);
__decorate([
    (0, common_1.Get)(':partnerId/payments'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "payments", null);
__decorate([
    (0, common_1.Post)(':partnerId/payments'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.PartnerPaymentDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "addPayment", null);
__decorate([
    (0, common_1.Delete)(':partnerId/payments/:id'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('id')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "deletePayment", null);
__decorate([
    (0, common_1.Get)(':partnerId/overview'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "overview", null);
__decorate([
    (0, common_1.Get)(':partnerId/candidates'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "candidates", null);
__decorate([
    (0, common_1.Get)(':partnerId/vehicles/:invoiceId'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('invoiceId')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "vehicle", null);
__decorate([
    (0, common_1.Post)(':partnerId/vehicles'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.SelectInvoicesDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "select", null);
__decorate([
    (0, common_1.Post)(':partnerId/vehicles-all'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "selectAll", null);
__decorate([
    (0, common_1.Patch)(':partnerId/vehicles/:invoiceId'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('invoiceId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, settlement_dto_1.UpdatePartnerVehicleDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "updateVehicle", null);
__decorate([
    (0, common_1.Delete)(':partnerId/vehicles/:invoiceId'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('invoiceId')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "unselect", null);
__decorate([
    (0, common_1.Get)(':partnerId/trucks/candidates'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "truckCandidates", null);
__decorate([
    (0, common_1.Get)(':partnerId/trucks/:invoiceId'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('invoiceId')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "truck", null);
__decorate([
    (0, common_1.Post)(':partnerId/trucks'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.SelectInvoicesDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "addTrucks", null);
__decorate([
    (0, common_1.Delete)(':partnerId/trucks/:invoiceId'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('invoiceId')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "removeTruck", null);
__decorate([
    (0, common_1.Put)(':partnerId/shipping/:manifestId/amount'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('manifestId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, settlement_dto_1.ShippingAmountDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "setShippingAmount", null);
__decorate([
    (0, common_1.Get)(':partnerId/shipping/candidates'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "shippingCandidates", null);
__decorate([
    (0, common_1.Post)(':partnerId/shipping'),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, settlement_dto_1.SelectManifestsDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "addShipping", null);
__decorate([
    (0, common_1.Delete)(':partnerId/shipping/:manifestId'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('manifestId')),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "removeShipping", null);
__decorate([
    (0, common_1.Put)(':partnerId/vehicles/:invoiceId/week'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('partnerId')),
    __param(1, (0, common_1.Param)('invoiceId')),
    __param(2, (0, common_1.Body)()),
    __param(3, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, settlement_dto_1.SetItemWeekDto, Object]),
    __metadata("design:returntype", void 0)
], SettlementController.prototype, "setItemWeek", null);
exports.SettlementController = SettlementController = __decorate([
    (0, common_1.Controller)('settlement'),
    (0, common_1.UseGuards)(settlement_viewer_guard_1.SettlementViewerGuard),
    __metadata("design:paramtypes", [settlement_service_1.SettlementService])
], SettlementController);
//# sourceMappingURL=settlement.controller.js.map