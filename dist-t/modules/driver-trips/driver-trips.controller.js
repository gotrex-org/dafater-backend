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
exports.DriverTripsController = void 0;
const common_1 = require("@nestjs/common");
const driver_trips_service_1 = require("./driver-trips.service");
const driver_trips_dto_1 = require("./dto/driver-trips.dto");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
let DriverTripsController = class DriverTripsController {
    constructor(service) {
        this.service = service;
    }
    findAll(status, pendingBalance) {
        return this.service.findAll({ status, pendingBalance: pendingBalance === 'true' });
    }
    create(dto, user) {
        return this.service.create(dto, user?.intId);
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    update(id, dto) {
        return this.service.update(id, dto);
    }
    invoiceCandidates(id) {
        return this.service.invoiceCandidates(id);
    }
    linkInvoice(id, dto) {
        return this.service.linkInvoice(id, dto.invoiceId?.trim() || null, dto.dealId?.trim() || null);
    }
    addPayment(id, dto, user) {
        return this.service.addPayment(id, dto, user?.intId);
    }
    deletePayment(id, payId) {
        return this.service.deletePayment(id, payId);
    }
    setArrival(id, dto) {
        return this.service.setArrival(id, dto);
    }
    updateWeightDiff(id, dto) {
        return this.service.updateWeightDiff(id, dto);
    }
    remove(id) {
        return this.service.remove(id);
    }
};
exports.DriverTripsController = DriverTripsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)('status')),
    __param(1, (0, common_1.Query)('pendingBalance')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "findAll", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.Permissions)('manifests', 'driver-trips', 'shipping'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [driver_trips_dto_1.CreateDriverTripDto, Object]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "create", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "findOne", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.Permissions)('manifests', 'driver-trips', 'shipping'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, driver_trips_dto_1.UpdateDriverTripDto]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "update", null);
__decorate([
    (0, common_1.Get)(':id/invoice-candidates'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "invoiceCandidates", null);
__decorate([
    (0, common_1.Patch)(':id/invoice'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, driver_trips_dto_1.LinkInvoiceDto]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "linkInvoice", null);
__decorate([
    (0, common_1.Post)(':id/payments'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, driver_trips_dto_1.AddPaymentDto, Object]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "addPayment", null);
__decorate([
    (0, common_1.Delete)(':id/payments/:payId'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('payId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "deletePayment", null);
__decorate([
    (0, common_1.Patch)(':id/arrival'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, driver_trips_dto_1.SetArrivalDto]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "setArrival", null);
__decorate([
    (0, common_1.Patch)(':id/weight-diff'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, driver_trips_dto_1.PatchWeightDiffDto]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "updateWeightDiff", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], DriverTripsController.prototype, "remove", null);
exports.DriverTripsController = DriverTripsController = __decorate([
    (0, common_1.Controller)('driver-trips'),
    (0, permissions_decorator_1.Permissions)('manifests', 'driver-trips'),
    __metadata("design:paramtypes", [driver_trips_service_1.DriverTripsService])
], DriverTripsController);
//# sourceMappingURL=driver-trips.controller.js.map