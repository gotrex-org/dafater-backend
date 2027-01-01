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
exports.ForexController = void 0;
const common_1 = require("@nestjs/common");
const admin_decorator_1 = require("../../common/decorators/admin.decorator");
const permissions_decorator_1 = require("../../common/decorators/permissions.decorator");
const forex_dto_1 = require("./dto/forex.dto");
const forex_service_1 = require("./forex.service");
let ForexController = class ForexController {
    constructor(service) {
        this.service = service;
    }
    findAll() { return this.service.findAll(); }
    findOne(uid) { return this.service.findOne(uid); }
    create(dto) { return this.service.create(dto); }
    update(uid, dto) { return this.service.update(uid, dto); }
    remove(uid) { return this.service.remove(uid); }
    egpIn(uid, dto) { return this.service.egpIn(uid, dto); }
    usdOut(uid, dto) { return this.service.usdOut(uid, dto); }
    settle(uid, dto) { return this.service.settle(uid, dto); }
    updateTx(txUid, dto) { return this.service.updateTx(txUid, dto); }
    deleteTx(txUid) { return this.service.deleteTx(txUid); }
};
exports.ForexController = ForexController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "findAll", null);
__decorate([
    (0, common_1.Get)(':uid'),
    __param(0, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "findOne", null);
__decorate([
    (0, common_1.Post)(),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [forex_dto_1.CreateAgentDto]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "create", null);
__decorate([
    (0, common_1.Patch)(':uid'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, forex_dto_1.UpdateAgentDto]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "update", null);
__decorate([
    (0, common_1.Delete)(':uid'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "remove", null);
__decorate([
    (0, common_1.Post)(':uid/egp-in'),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, forex_dto_1.EgpInDto]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "egpIn", null);
__decorate([
    (0, common_1.Post)(':uid/usd-out'),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, forex_dto_1.UsdOutDto]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "usdOut", null);
__decorate([
    (0, common_1.Post)(':uid/settle'),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, forex_dto_1.SettleDto]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "settle", null);
__decorate([
    (0, common_1.Patch)('tx/:txUid'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('txUid')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, forex_dto_1.UpdateAgentTxDto]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "updateTx", null);
__decorate([
    (0, common_1.Delete)('tx/:txUid'),
    (0, admin_decorator_1.AdminOnly)(),
    __param(0, (0, common_1.Param)('txUid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], ForexController.prototype, "deleteTx", null);
exports.ForexController = ForexController = __decorate([
    (0, common_1.Controller)('forex'),
    (0, permissions_decorator_1.Permissions)('forex'),
    __metadata("design:paramtypes", [forex_service_1.ForexService])
], ForexController);
//# sourceMappingURL=forex.controller.js.map