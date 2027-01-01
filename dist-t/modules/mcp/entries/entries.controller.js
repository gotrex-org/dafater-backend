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
exports.EntriesController = void 0;
const common_1 = require("@nestjs/common");
const current_user_decorator_1 = require("../../../common/decorators/current-user.decorator");
const entries_service_1 = require("./entries.service");
let EntriesController = class EntriesController {
    constructor(service) {
        this.service = service;
    }
    view(uid, user) {
        return this.service.view(uid, user);
    }
    confirm(uid, user) {
        return this.service.confirm(uid, user);
    }
    cancel(uid, user) {
        return this.service.cancel(uid, user);
    }
};
exports.EntriesController = EntriesController;
__decorate([
    (0, common_1.Get)(':uid'),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], EntriesController.prototype, "view", null);
__decorate([
    (0, common_1.Post)(':uid/confirm'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], EntriesController.prototype, "confirm", null);
__decorate([
    (0, common_1.Post)(':uid/cancel'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('uid')),
    __param(1, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], EntriesController.prototype, "cancel", null);
exports.EntriesController = EntriesController = __decorate([
    (0, common_1.Controller)('claude-entries'),
    __metadata("design:paramtypes", [entries_service_1.EntriesService])
], EntriesController);
//# sourceMappingURL=entries.controller.js.map