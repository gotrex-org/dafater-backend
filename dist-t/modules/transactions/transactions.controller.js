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
exports.TransactionsController = void 0;
const common_1 = require("@nestjs/common");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const current_user_decorator_1 = require("../../common/decorators/current-user.decorator");
const pagination_dto_1 = require("../../common/dto/pagination.dto");
const transactions_dto_1 = require("./dto/transactions.dto");
const transactions_service_1 = require("./transactions.service");
const prisma_service_1 = require("../../prisma/prisma.service");
const transfer_sync_1 = require("../../common/transfer-sync");
let TransactionsController = class TransactionsController {
    constructor(service, prisma) {
        this.service = service;
        this.prisma = prisma;
    }
    list(q, user) {
        return this.service.list(q, user);
    }
    freightLines(search) {
        return this.service.freightLines(search);
    }
    recentChoices(user) {
        return this.service.recentChoices(user);
    }
    agentRate(date) {
        return this.service.agentRate(date);
    }
    pending() {
        return this.service.pendingList();
    }
    post(dto, user) {
        return this.service.post(dto, user);
    }
    resolve(id, dto, user) {
        return this.service.resolve(id, dto, user);
    }
    async update(id, dto, user) {
        const updated = await this.service.update(id, dto, user);
        await (0, transfer_sync_1.syncPairedPartyLeg)(this.prisma, id);
        return updated;
    }
    remove(id, user) {
        return this.service.remove(id, user);
    }
};
exports.TransactionsController = TransactionsController;
__decorate([
    (0, common_1.Get)(),
    __param(0, (0, common_1.Query)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [pagination_dto_1.PaginationQueryDto, Object]),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "list", null);
__decorate([
    (0, common_1.Get)('freight-lines'),
    (0, permissions_decorator_1.Permissions)('entry', 'treasury.settle'),
    __param(0, (0, common_1.Query)('search')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "freightLines", null);
__decorate([
    (0, common_1.Get)('recent-choices'),
    (0, permissions_decorator_1.Permissions)('entry'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "recentChoices", null);
__decorate([
    (0, common_1.Get)('agent-rate'),
    (0, permissions_decorator_1.Permissions)('entry'),
    __param(0, (0, common_1.Query)('date')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "agentRate", null);
__decorate([
    (0, common_1.Get)('pending'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "pending", null);
__decorate([
    (0, common_1.Post)(),
    (0, permissions_decorator_1.Permissions)('entry', 'treasury.settle'),
    __param(0, (0, common_1.Body)()),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [transactions_dto_1.PostEntryDto, Object]),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "post", null);
__decorate([
    (0, common_1.Patch)(':id/resolve'),
    (0, permissions_decorator_1.Permissions)('entry'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, transactions_dto_1.ResolveDto, Object]),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "resolve", null);
__decorate([
    (0, common_1.Patch)(':id'),
    (0, permissions_decorator_1.Permissions)('entry'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, transactions_dto_1.UpdateTransactionDto, Object]),
    __metadata("design:returntype", Promise)
], TransactionsController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':id'),
    (0, permissions_decorator_1.Permissions)('entry'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], TransactionsController.prototype, "remove", null);
exports.TransactionsController = TransactionsController = __decorate([
    (0, common_1.Controller)('transactions'),
    (0, permissions_decorator_1.Permissions)('entry', 'treasury', 'ledger'),
    __metadata("design:paramtypes", [transactions_service_1.TransactionsService, prisma_service_1.PrismaService])
], TransactionsController);
//# sourceMappingURL=transactions.controller.js.map