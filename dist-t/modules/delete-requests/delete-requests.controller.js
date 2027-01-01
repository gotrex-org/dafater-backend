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
exports.DeleteRequestsController = void 0;
const common_1 = require("@nestjs/common");
const primary_guard_1 = require("../../auth/guards/primary.guard");
const delete_requests_service_1 = require("./delete-requests.service");
let DeleteRequestsController = class DeleteRequestsController {
    constructor(service) {
        this.service = service;
    }
    list() { return this.service.list(); }
    approve(uid, req, body) {
        const mode = body?.mode === 'cascade' || body?.mode === 'archive' ? body.mode : undefined;
        return this.service.approve(uid, req.headers?.authorization, mode);
    }
    reject(uid) { return this.service.reject(uid); }
};
exports.DeleteRequestsController = DeleteRequestsController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], DeleteRequestsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)(':uid/approve'),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, common_1.Req)()),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object, Object]),
    __metadata("design:returntype", void 0)
], DeleteRequestsController.prototype, "approve", null);
__decorate([
    (0, common_1.Post)(':uid/reject'),
    __param(0, (0, common_1.Param)('uid')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], DeleteRequestsController.prototype, "reject", null);
exports.DeleteRequestsController = DeleteRequestsController = __decorate([
    (0, common_1.Controller)('delete-requests'),
    (0, common_1.UseGuards)(primary_guard_1.PrimaryGuard),
    __metadata("design:paramtypes", [delete_requests_service_1.DeleteRequestsService])
], DeleteRequestsController);
//# sourceMappingURL=delete-requests.controller.js.map