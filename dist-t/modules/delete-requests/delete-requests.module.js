"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DeleteRequestsModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const delete_requests_controller_1 = require("./delete-requests.controller");
const delete_requests_service_1 = require("./delete-requests.service");
const delete_approval_interceptor_1 = require("./delete-approval.interceptor");
let DeleteRequestsModule = class DeleteRequestsModule {
};
exports.DeleteRequestsModule = DeleteRequestsModule;
exports.DeleteRequestsModule = DeleteRequestsModule = __decorate([
    (0, common_1.Module)({
        controllers: [delete_requests_controller_1.DeleteRequestsController],
        providers: [delete_requests_service_1.DeleteRequestsService, { provide: core_1.APP_INTERCEPTOR, useClass: delete_approval_interceptor_1.DeleteApprovalInterceptor }],
    })
], DeleteRequestsModule);
//# sourceMappingURL=delete-requests.module.js.map