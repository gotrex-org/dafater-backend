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
Object.defineProperty(exports, "__esModule", { value: true });
exports.SettlementViewerGuard = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const admin_decorator_1 = require("../../common/decorators/admin.decorator");
let SettlementViewerGuard = class SettlementViewerGuard {
    constructor(reflector) {
        this.reflector = reflector;
    }
    canActivate(ctx) {
        const req = ctx.switchToHttp().getRequest();
        const user = req.user;
        if (user?.isPrimary)
            return true;
        if (!user?.settlementLinked)
            throw new common_1.ForbiddenException('التصفية متاحة للحساب المربوط باسم فقط');
        req.user = { ...user, admin: false };
        const adminOnly = this.reflector.getAllAndOverride(admin_decorator_1.ADMIN_KEY, [ctx.getHandler(), ctx.getClass()]);
        if (adminOnly)
            throw new common_1.ForbiddenException('هذه العملية للمالك فقط');
        return true;
    }
};
exports.SettlementViewerGuard = SettlementViewerGuard;
exports.SettlementViewerGuard = SettlementViewerGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [core_1.Reflector])
], SettlementViewerGuard);
//# sourceMappingURL=settlement-viewer.guard.js.map