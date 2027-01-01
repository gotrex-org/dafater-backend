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
exports.DeleteApprovalInterceptor = exports.NoDeleteApproval = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const rxjs_1 = require("rxjs");
const delete_requests_service_1 = require("./delete-requests.service");
const NO_APPROVAL = 'noDeleteApproval';
const NoDeleteApproval = () => (0, common_1.SetMetadata)(NO_APPROVAL, true);
exports.NoDeleteApproval = NoDeleteApproval;
let DeleteApprovalInterceptor = class DeleteApprovalInterceptor {
    constructor(service, reflector) {
        this.service = service;
        this.reflector = reflector;
    }
    intercept(ctx, next) {
        const req = ctx.switchToHttp().getRequest();
        if (req.method !== 'DELETE' || !req.user || req.user.isPrimary || this.reflector.get(NO_APPROVAL, ctx.getHandler()))
            return next.handle();
        const res = ctx.switchToHttp().getResponse();
        res.status(common_1.HttpStatus.ACCEPTED);
        return (0, rxjs_1.from)(this.service.request(String(req.originalUrl || req.url || ''), req.user.intId));
    }
};
exports.DeleteApprovalInterceptor = DeleteApprovalInterceptor;
exports.DeleteApprovalInterceptor = DeleteApprovalInterceptor = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [delete_requests_service_1.DeleteRequestsService, core_1.Reflector])
], DeleteApprovalInterceptor);
//# sourceMappingURL=delete-approval.interceptor.js.map