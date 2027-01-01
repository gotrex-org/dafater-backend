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
exports.UpdateSenderDto = exports.CreateSenderDto = exports.UpdateSectionDto = exports.CreateSectionDto = exports.SetSectionDto = exports.SetStatusDto = exports.MessagesQueryDto = exports.STATUSES = void 0;
const class_validator_1 = require("class-validator");
exports.STATUSES = ['NEW', 'REVIEWED', 'IGNORED'];
class MessagesQueryDto {
}
exports.MessagesQueryDto = MessagesQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.STATUSES),
    __metadata("design:type", String)
], MessagesQueryDto.prototype, "status", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MessagesQueryDto.prototype, "senderId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MessagesQueryDto.prototype, "sectionId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MessagesQueryDto.prototype, "from", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MessagesQueryDto.prototype, "to", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], MessagesQueryDto.prototype, "before", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], MessagesQueryDto.prototype, "limit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['true']),
    __metadata("design:type", String)
], MessagesQueryDto.prototype, "blocked", void 0);
class SetStatusDto {
}
exports.SetStatusDto = SetStatusDto;
__decorate([
    (0, class_validator_1.IsIn)(exports.STATUSES, { message: 'حالة الرسالة غير صحيحة' }),
    __metadata("design:type", String)
], SetStatusDto.prototype, "status", void 0);
class SetSectionDto {
}
exports.SetSectionDto = SetSectionDto;
__decorate([
    (0, class_validator_1.IsString)({ message: 'اختر القسم' }),
    (0, class_validator_1.IsNotEmpty)({ message: 'اختر القسم' }),
    __metadata("design:type", String)
], SetSectionDto.prototype, "sectionId", void 0);
class CreateSectionDto {
}
exports.CreateSectionDto = CreateSectionDto;
__decorate([
    (0, class_validator_1.IsString)({ message: 'اكتب اسم القسم' }),
    (0, class_validator_1.IsNotEmpty)({ message: 'اكتب اسم القسم' }),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], CreateSectionDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(10_000, { message: 'التعليمات أطول من المسموح' }),
    __metadata("design:type", String)
], CreateSectionDto.prototype, "instructions", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], CreateSectionDto.prototype, "partyId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], CreateSectionDto.prototype, "warehouseId", void 0);
class UpdateSectionDto {
}
exports.UpdateSectionDto = UpdateSectionDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(80),
    __metadata("design:type", String)
], UpdateSectionDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(10_000, { message: 'التعليمات أطول من المسموح' }),
    __metadata("design:type", String)
], UpdateSectionDto.prototype, "instructions", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateSectionDto.prototype, "partyId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateSectionDto.prototype, "warehouseId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateSectionDto.prototype, "active", void 0);
class CreateSenderDto {
}
exports.CreateSenderDto = CreateSenderDto;
__decorate([
    (0, class_validator_1.IsString)({ message: 'اكتب اسم المرسل' }),
    (0, class_validator_1.IsNotEmpty)({ message: 'اكتب اسم المرسل' }),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], CreateSenderDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsString)({ message: 'اختر المخزن' }),
    (0, class_validator_1.IsNotEmpty)({ message: 'اختر المخزن' }),
    __metadata("design:type", String)
], CreateSenderDto.prototype, "warehouseId", void 0);
__decorate([
    (0, class_validator_1.IsArray)({ message: 'اختر قسماً واحداً على الأقل' }),
    (0, class_validator_1.ArrayNotEmpty)({ message: 'اختر قسماً واحداً على الأقل' }),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], CreateSenderDto.prototype, "sectionIds", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateSenderDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreateSenderDto.prototype, "messageId", void 0);
class UpdateSenderDto {
}
exports.UpdateSenderDto = UpdateSenderDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'اكتب اسم المرسل' }),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], UpdateSenderDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'اختر المخزن' }),
    __metadata("design:type", String)
], UpdateSenderDto.prototype, "warehouseId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)({ message: 'اختر قسماً واحداً على الأقل' }),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], UpdateSenderDto.prototype, "sectionIds", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdateSenderDto.prototype, "phone", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateSenderDto.prototype, "active", void 0);
//# sourceMappingURL=whatsapp.dto.js.map