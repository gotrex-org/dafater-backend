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
exports.PartiesController = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const parties_service_1 = require("./parties.service");
const delete_mode_1 = require("../../common/delete-mode");
const party_dto_1 = require("./dto/party.dto");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const admin_decorator_1 = require("../../common/decorators/admin.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
let PartiesController = class PartiesController {
    constructor(service) {
        this.service = service;
    }
    findAll(user, q, role, includeHidden) {
        return this.service.findAll(q, role, includeHidden === 'true', user);
    }
    myLedger(req, from, to) {
        const partyId = req.user?.partyId;
        if (!partyId)
            throw new common_1.ForbiddenException('No party linked to this account');
        return this.service.clientLedger(partyId, from, to);
    }
    directSaleParty() {
        return this.service.getDirectSaleParty();
    }
    findOne(id, user) {
        return this.service.findOne(id, user);
    }
    ledger(id, user, from, to) {
        return this.service.ledger(id, from, to, user);
    }
    create(dto) {
        return this.service.create(dto);
    }
    update(id, dto) {
        return this.service.update(id, dto);
    }
    linkParty(id, dto) {
        return this.service.linkParty(id, dto);
    }
    unlinkParty(id) {
        return this.service.unlinkParty(id);
    }
    remove(id, cascade, archive) {
        return this.service.remove(id, (0, delete_mode_1.parseDeleteMode)(cascade, archive));
    }
};
exports.PartiesController = PartiesController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Query)()),
    __param(2, (0, common_1.Query)('role')),
    __param(3, (0, common_1.Query)('includeHidden')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, pagination_dto_1.PaginationQueryDto, String, String]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)('my/ledger'),
    (0, permissions_decorator_1.Permissions)(),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('from')),
    __param(2, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "myLedger", null);
__decorate([
    (0, common_1.Get)('direct-sale'),
    (0, permissions_decorator_1.Permissions)('invoices', 'entry'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "directSaleParty", null);
__decorate([
    (0, common_1.Get)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "findOne", null);
__decorate([
    (0, common_1.Get)(':id/ledger'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __param(2, (0, common_1.Query)('from')),
    __param(3, (0, common_1.Query)('to')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, String, String]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "ledger", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.Permissions)('settings', 'invoices'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [party_dto_1.CreatePartyDto]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.Permissions)('settings', 'invoices'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, party_dto_1.UpdatePartyDto]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "update", null);
__decorate([
    (0, common_1.Patch)(':id/link'),
    (0, permissions_decorator_1.Permissions)('settings'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, party_dto_1.LinkPartyDto]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "linkParty", null);
__decorate([
    (0, common_1.Delete)(':id/link'),
    (0, permissions_decorator_1.Permissions)('settings'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "unlinkParty", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)('cascade')),
    __param(2, (0, common_1.Query)('archive')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String]),
    __metadata("design:returntype", void 0)
], PartiesController.prototype, "remove", null);
exports.PartiesController = PartiesController = __decorate([
    (0, common_1.Controller)('parties'),
    (0, permissions_decorator_1.Permissions)('ledger', 'settings', 'invoices', 'entry'),
    __metadata("design:paramtypes", [parties_service_1.PartiesService])
], PartiesController);
//# sourceMappingURL=parties.controller.js.map