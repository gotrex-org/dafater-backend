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
exports.InvoicesController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const invoices_dto_1 = require("./dto/invoices.dto");
const invoices_service_1 = require("./invoices.service");
const invoice_edits_service_1 = require("./invoice-edits.service");
const primary_guard_1 = require("../../auth/guards/primary.guard");
let InvoicesController = class InvoicesController {
    constructor(service, edits) {
        this.service = service;
        this.edits = edits;
    }
    findAll(q, kind, partyId, archived) {
        return this.service.findAll(q, kind, partyId, archived === 'true');
    }
    nextNo(partyId) {
        return this.service.peekNextNo(partyId);
    }
    myInvoices(req) {
        return this.service.myInvoices(req.user?.partyId);
    }
    myManifestTabs(req, uid) {
        return this.service.myManifestTabs(req.user?.partyId, uid);
    }
    myInvoice(req, uid) {
        return this.service.myInvoice(req.user?.partyId, uid);
    }
    editRequests() {
        return this.edits.list();
    }
    editRequest(uid) {
        return this.edits.detail(uid);
    }
    approveEdit(uid) {
        return this.edits.approve(uid);
    }
    rejectEdit(uid) {
        return this.edits.reject(uid);
    }
    sheet(id) {
        return this.service.sheet(id);
    }
    setArchived(id, dto) {
        return this.service.setArchived(id, dto.archived);
    }
    post(id, user) {
        return this.service.post(id, user?.intId);
    }
    manifestTabs(id) {
        return this.service.manifestTabs(id);
    }
    setManifestTabClosed(uid, dto, user) {
        return this.service.setManifestTabClosed(uid, dto.closed, user?.name);
    }
    findOne(id) {
        return this.service.findOne(id);
    }
    create(dto, user) {
        return this.service.create(dto, user?.intId);
    }
    updateCommission(id, dto) {
        return this.service.updateCommission(id, dto);
    }
    async update(id, dto, user) {
        if (!user?.isPrimary) {
            const canPost = !!user?.admin || !!user?.views?.includes('invoices.edit');
            if (canPost && (await this.service.isPostOnly(id, dto)))
                return this.service.post(id, user?.intId);
            this.service.validate(dto);
            return this.edits.request(id, dto, user?.intId);
        }
        return this.service.update(id, dto, user?.intId);
    }
    remove(id, cascade) {
        return this.service.remove(id, cascade === 'true');
    }
};
exports.InvoicesController = InvoicesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, common_1.Query)('kind')),
    __param(2, (0, common_1.Query)('partyId')),
    __param(3, (0, common_1.Query)('archived')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationQueryDto, String, String, String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('next-no'),
    __param(0, (0, common_1.Query)('partyId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "nextNo", null);
__decorate([
    (0, common_1.Get)('my'),
    (0, permissions_decorator_1.Permissions)(),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "myInvoices", null);
__decorate([
    (0, common_1.Get)('my/:uid/manifest-tabs'),
    (0, permissions_decorator_1.Permissions)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "myManifestTabs", null);
__decorate([
    (0, common_1.Get)('my/:uid'),
    (0, permissions_decorator_1.Permissions)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "myInvoice", null);
__decorate([
    (0, common_1.Get)('edit-requests'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "editRequests", null);
__decorate([
    (0, common_1.Get)('edit-requests/:uid'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "editRequest", null);
__decorate([
    (0, common_1.Post)('edit-requests/:uid/approve'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "approveEdit", null);
__decorate([
    (0, common_1.Post)('edit-requests/:uid/reject'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __param(0, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "rejectEdit", null);
__decorate([
    (0, common_1.Get)(':id/sheet'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "sheet", null);
__decorate([
    (0, common_1.Patch)(':id/archived'),
    (0, permissions_decorator_1.Permissions)('invoices.edit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, invoices_dto_1.InvoiceArchivedDto]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "setArchived", null);
__decorate([
    (0, common_1.Patch)(':id/post'),
    (0, permissions_decorator_1.Permissions)('invoices.edit'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "post", null);
__decorate([
    (0, common_1.Get)(':id/manifest-tabs'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "manifestTabs", null);
__decorate([
    (0, common_1.Patch)('manifest-tabs/:uid/closed'),
    (0, permissions_decorator_1.Permissions)('manifests.close'),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, invoices_dto_1.ManifestTabClosedDto, Object]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "setManifestTabClosed", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [invoices_dto_1.CreateInvoiceDto, Object]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id/commission'),
    (0, permissions_decorator_1.Permissions)('invoices.commission'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, invoices_dto_1.CommissionDto]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "updateCommission", null);
__decorate([
    (0, common_1.Patch)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, invoices_dto_1.UpdateInvoiceDto, Object]),
    __metadata("design:returntype", Promise)
], InvoicesController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, permissions_decorator_1.Permissions)('invoices.delete'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('cascade')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], InvoicesController.prototype, "remove", null);
exports.InvoicesController = InvoicesController = __decorate([
    (0, common_1.Controller)('invoices'),
    (0, permissions_decorator_1.Permissions)('invoices'),
    __metadata("design:paramtypes", [invoices_service_1.InvoicesService, invoice_edits_service_1.InvoiceEditsService])
], InvoicesController);
//# sourceMappingURL=invoices.controller.js.map