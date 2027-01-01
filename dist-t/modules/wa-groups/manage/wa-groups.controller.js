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
exports.WaGroupsController = void 0;
const common_1 = require("@nestjs/common");
const throttler_1 = require("@nestjs/throttler");
const current_user_decorator_1 = require("../../../common/decorators/current-user.decorator");
const delete_approval_interceptor_1 = require("../../delete-requests/delete-approval.interceptor");
const whatsapp_guard_1 = require("../../whatsapp/whatsapp.guard");
const wa_link_service_1 = require("../link/wa-link.service");
const dto_1 = require("./dto");
const groups_service_1 = require("./groups.service");
const teach_service_1 = require("./teach.service");
const wa_linker_guard_1 = require("./wa-linker.guard");
const INLINE = /^(image\/(jpeg|png|webp|gif)|audio\/[\w.+-]+|video\/[\w.+-]+|application\/pdf)$/;
let WaGroupsController = class WaGroupsController {
    constructor(link, groups, teach) {
        this.link = link;
        this.groups = groups;
        this.teach = teach;
    }
    status(user) { return this.link.status(user.linksWa); }
    start(dto) { return this.link.start(dto.phone); }
    cancel() { this.link.cancel(); }
    unlink() { return this.link.unlink(); }
    sync() { return this.link.sync(); }
    list() { return this.groups.list(); }
    add(dto) { return this.groups.add(dto.name); }
    remove(id) { return this.groups.remove(id); }
    update(id, dto) { return this.groups.update(id, dto); }
    summary(id, q) { return this.groups.summary(id, q); }
    messages(id, q) { return this.groups.messages(id, q); }
    rules(id) { return this.teach.rules(id); }
    note(id, dto) { return this.teach.note(id, dto.text); }
    forget(id, rule) { return this.teach.forget(id, rule); }
    reread(id) { return this.teach.reread(id); }
    message(id) { return this.groups.message(id); }
    suggest(id, dto) { return this.teach.suggest(id, dto); }
    save(id, dto) { return this.teach.save(id, dto); }
    record(id, dto) { return this.teach.record(id, dto); }
    unrecord(id) { return this.teach.unrecord(id); }
    async media(id, res) {
        const { data, mime, name } = await this.groups.file(id);
        const type = (mime ?? '').split(';')[0].trim().toLowerCase();
        const inline = INLINE.test(type);
        res.set({
            'Content-Type': inline ? type : 'application/octet-stream',
            'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(name ?? 'file')}`,
            'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
        });
        res.end(data);
    }
};
exports.WaGroupsController = WaGroupsController;
__decorate([
    (0, throttler_1.SkipThrottle)(),
    (0, common_1.Get)('link'),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "status", null);
__decorate([
    (0, common_1.Post)('link'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(wa_linker_guard_1.WaLinkerGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.LinkDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "start", null);
__decorate([
    (0, common_1.Post)('link/cancel'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(wa_linker_guard_1.WaLinkerGuard),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "cancel", null);
__decorate([
    (0, common_1.Delete)('link'),
    (0, delete_approval_interceptor_1.NoDeleteApproval)(),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(wa_linker_guard_1.WaLinkerGuard),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "unlink", null);
__decorate([
    (0, common_1.Post)('sync'),
    (0, common_1.HttpCode)(204),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "sync", null);
__decorate([
    (0, common_1.Get)('groups'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "list", null);
__decorate([
    (0, common_1.Post)('groups'),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(wa_linker_guard_1.WaLinkerGuard),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [dto_1.AddGroupDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "add", null);
__decorate([
    (0, common_1.Delete)('groups/:id'),
    (0, delete_approval_interceptor_1.NoDeleteApproval)(),
    (0, common_1.HttpCode)(204),
    (0, common_1.UseGuards)(wa_linker_guard_1.WaLinkerGuard),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "remove", null);
__decorate([
    (0, common_1.Patch)('groups/:id'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.UpdateGroupDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "update", null);
__decorate([
    (0, common_1.Get)('groups/:id/summary'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.PeriodDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "summary", null);
__decorate([
    (0, common_1.Get)('groups/:id/messages'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Query)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.GroupMessagesDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "messages", null);
__decorate([
    (0, common_1.Get)('groups/:id/rules'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "rules", null);
__decorate([
    (0, common_1.Post)('groups/:id/rules'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.NoteDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "note", null);
__decorate([
    (0, common_1.Delete)('groups/:id/rules/:rule'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Param)('rule')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "forget", null);
__decorate([
    (0, common_1.Post)('groups/:id/reread'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "reread", null);
__decorate([
    (0, common_1.Get)('messages/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "message", null);
__decorate([
    (0, common_1.Post)('messages/:id/suggest'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.ReadingDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "suggest", null);
__decorate([
    (0, common_1.Put)('messages/:id/reading'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.SaveReadingDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "save", null);
__decorate([
    (0, common_1.Post)('messages/:id/record'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, dto_1.RecordDto]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "record", null);
__decorate([
    (0, common_1.Delete)('messages/:id/record'),
    (0, common_1.HttpCode)(204),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], WaGroupsController.prototype, "unrecord", null);
__decorate([
    (0, throttler_1.SkipThrottle)(),
    (0, common_1.Get)('messages/:id/media'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Res)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], WaGroupsController.prototype, "media", null);
exports.WaGroupsController = WaGroupsController = __decorate([
    (0, common_1.Controller)('wa-groups'),
    (0, common_1.UseGuards)(whatsapp_guard_1.WhatsAppGuard),
    __metadata("design:paramtypes", [wa_link_service_1.WaLinkService, groups_service_1.GroupsService, teach_service_1.TeachService])
], WaGroupsController);
//# sourceMappingURL=wa-groups.controller.js.map