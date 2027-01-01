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
exports.NoteDto = exports.RecordDto = exports.SaveReadingDto = exports.ReadingDto = exports.MovementDto = exports.GroupMessagesDto = exports.PeriodDto = exports.UpdateGroupDto = exports.AddGroupDto = exports.LinkDto = exports.RECORD_TYPES = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
exports.RECORD_TYPES = ['MANIFEST', 'PURCHASE', 'ADJUSTMENT', 'NONE'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
class LinkDto {
}
exports.LinkDto = LinkDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], LinkDto.prototype, "phone", void 0);
class AddGroupDto {
}
exports.AddGroupDto = AddGroupDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'اكتب اسم الجروب' }),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], AddGroupDto.prototype, "name", void 0);
class UpdateGroupDto {
}
exports.UpdateGroupDto = UpdateGroupDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'اكتب اسم الجروب' }),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], UpdateGroupDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], UpdateGroupDto.prototype, "warehouseId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(10_000, { message: 'التعليمات أطول من المسموح' }),
    __metadata("design:type", String)
], UpdateGroupDto.prototype, "instructions", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.RECORD_TYPES),
    __metadata("design:type", String)
], UpdateGroupDto.prototype, "recordIn", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.RECORD_TYPES),
    __metadata("design:type", String)
], UpdateGroupDto.prototype, "recordOut", void 0);
class PeriodDto {
}
exports.PeriodDto = PeriodDto;
__decorate([
    (0, class_validator_1.Matches)(DAY, { message: 'التاريخ غير صحيح' }),
    __metadata("design:type", String)
], PeriodDto.prototype, "from", void 0);
__decorate([
    (0, class_validator_1.Matches)(DAY, { message: 'التاريخ غير صحيح' }),
    __metadata("design:type", String)
], PeriodDto.prototype, "to", void 0);
class GroupMessagesDto {
}
exports.GroupMessagesDto = GroupMessagesDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['goods', 'unclear', 'open']),
    __metadata("design:type", String)
], GroupMessagesDto.prototype, "show", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], GroupMessagesDto.prototype, "before", void 0);
class MovementDto {
}
exports.MovementDto = MovementDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], MovementDto.prototype, "was", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['IN', 'OUT'], { message: 'اختر: نزل أو اترفع' }),
    __metadata("design:type", String)
], MovementDto.prototype, "direction", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], MovementDto.prototype, "productId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'اكتب الصنف' }),
    (0, class_validator_1.MaxLength)(200),
    __metadata("design:type", String)
], MovementDto.prototype, "item", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({}, { message: 'اكتب الكمية' }),
    (0, class_validator_1.IsPositive)({ message: 'الكمية يجب أن تكون أكبر من صفر' }),
    __metadata("design:type", Number)
], MovementDto.prototype, "qty", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", Object)
], MovementDto.prototype, "unit", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({}, { message: 'السعر غير صحيح' }),
    (0, class_validator_1.Min)(0, { message: 'السعر غير صحيح' }),
    __metadata("design:type", Object)
], MovementDto.prototype, "price", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", Object)
], MovementDto.prototype, "vehicleNo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", Object)
], MovementDto.prototype, "partyName", void 0);
class ReadingDto {
}
exports.ReadingDto = ReadingDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(100),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => MovementDto),
    __metadata("design:type", Array)
], ReadingDto.prototype, "movements", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(2000),
    __metadata("design:type", String)
], ReadingDto.prototype, "typed", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", Object)
], ReadingDto.prototype, "docNo", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(DAY, { message: 'تاريخ الإذن غير صحيح' }),
    __metadata("design:type", Object)
], ReadingDto.prototype, "docDate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({}, { message: 'إجمالي الورقة غير صحيح' }),
    (0, class_validator_1.Min)(0, { message: 'إجمالي الورقة غير صحيح' }),
    __metadata("design:type", Object)
], ReadingDto.prototype, "docTotal", void 0);
class SaveReadingDto extends ReadingDto {
}
exports.SaveReadingDto = SaveReadingDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], SaveReadingDto.prototype, "learn", void 0);
class RecordDto {
}
exports.RecordDto = RecordDto;
__decorate([
    (0, class_validator_1.IsIn)(['IN', 'OUT']),
    __metadata("design:type", String)
], RecordDto.prototype, "direction", void 0);
__decorate([
    (0, class_validator_1.IsIn)(exports.RECORD_TYPES),
    __metadata("design:type", String)
], RecordDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], RecordDto.prototype, "uids", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], RecordDto.prototype, "always", void 0);
class NoteDto {
}
exports.NoteDto = NoteDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'اكتب ما تريد أن يتعلمه' }),
    (0, class_validator_1.MaxLength)(600),
    __metadata("design:type", String)
], NoteDto.prototype, "text", void 0);
//# sourceMappingURL=dto.js.map