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
exports.ShippingAmountDto = exports.SelectManifestsDto = exports.PostItemsDto = exports.SetItemWeekDto = exports.UpdatePartnerVehicleDto = exports.SelectInvoicesDto = exports.UpdatePriceListDto = exports.CreatePriceListDto = exports.PriceListItemDto = exports.CreatePartnerDto = exports.PartnerPaymentDto = exports.PostedItemDto = exports.FixedRateDto = exports.SelectItemsDto = exports.ItemQtyDto = exports.ItemRefDto = exports.CapitalMovementDto = exports.PartnerUpsertDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const DAY = /^\d{4}-\d{2}-\d{2}$/;
class PartnerUpsertDto {
}
exports.PartnerUpsertDto = PartnerUpsertDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PartnerUpsertDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['CAPITAL', 'FIXED']),
    __metadata("design:type", String)
], PartnerUpsertDto.prototype, "shareBasis", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PartnerUpsertDto.prototype, "shippingEnabled", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], PartnerUpsertDto.prototype, "capital", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], PartnerUpsertDto.prototype, "cartonExpense", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], PartnerUpsertDto.prototype, "supplierIds", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], PartnerUpsertDto.prototype, "userId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], PartnerUpsertDto.prototype, "active", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PartnerUpsertDto.prototype, "note", void 0);
class CapitalMovementDto {
}
exports.CapitalMovementDto = CapitalMovementDto;
__decorate([
    (0, class_validator_1.Matches)(DAY, { message: 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD' }),
    __metadata("design:type", String)
], CapitalMovementDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    __metadata("design:type", Number)
], CapitalMovementDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CapitalMovementDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CapitalMovementDto.prototype, "treasuryId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CapitalMovementDto.prototype, "settle", void 0);
class ItemRefDto {
}
exports.ItemRefDto = ItemRefDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ItemRefDto.prototype, "invoiceId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], ItemRefDto.prototype, "productId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['invoice', 'deal']),
    __metadata("design:type", String)
], ItemRefDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], ItemRefDto.prototype, "qty", void 0);
class ItemQtyDto {
}
exports.ItemQtyDto = ItemQtyDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Object)
], ItemQtyDto.prototype, "qty", void 0);
class SelectItemsDto {
}
exports.SelectItemsDto = SelectItemsDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => ItemRefDto),
    __metadata("design:type", Array)
], SelectItemsDto.prototype, "items", void 0);
class FixedRateDto {
}
exports.FixedRateDto = FixedRateDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], FixedRateDto.prototype, "rate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], FixedRateDto.prototype, "percent", void 0);
class PostedItemDto extends FixedRateDto {
}
exports.PostedItemDto = PostedItemDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Object)
], PostedItemDto.prototype, "qty", void 0);
class PartnerPaymentDto {
}
exports.PartnerPaymentDto = PartnerPaymentDto;
__decorate([
    (0, class_validator_1.Matches)(DAY, { message: 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD' }),
    __metadata("design:type", String)
], PartnerPaymentDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], PartnerPaymentDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PartnerPaymentDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PartnerPaymentDto.prototype, "treasuryId", void 0);
class CreatePartnerDto extends PartnerUpsertDto {
}
exports.CreatePartnerDto = CreatePartnerDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePartnerDto.prototype, "name", void 0);
class PriceListItemDto {
}
exports.PriceListItemDto = PriceListItemDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PriceListItemDto.prototype, "productId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], PriceListItemDto.prototype, "price", void 0);
class CreatePriceListDto {
}
exports.CreatePriceListDto = CreatePriceListDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePriceListDto.prototype, "supplierId", void 0);
__decorate([
    (0, class_validator_1.Matches)(DAY, { message: 'يجب أن يكون تاريخ البداية بصيغة YYYY-MM-DD' }),
    __metadata("design:type", String)
], CreatePriceListDto.prototype, "weekStart", void 0);
__decorate([
    (0, class_validator_1.Matches)(DAY, { message: 'يجب أن يكون تاريخ النهاية بصيغة YYYY-MM-DD' }),
    __metadata("design:type", String)
], CreatePriceListDto.prototype, "weekEnd", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], CreatePriceListDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PriceListItemDto),
    __metadata("design:type", Array)
], CreatePriceListDto.prototype, "items", void 0);
class UpdatePriceListDto {
}
exports.UpdatePriceListDto = UpdatePriceListDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(DAY, { message: 'يجب أن يكون تاريخ البداية بصيغة YYYY-MM-DD' }),
    __metadata("design:type", String)
], UpdatePriceListDto.prototype, "weekStart", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(DAY, { message: 'يجب أن يكون تاريخ النهاية بصيغة YYYY-MM-DD' }),
    __metadata("design:type", String)
], UpdatePriceListDto.prototype, "weekEnd", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdatePriceListDto.prototype, "note", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => PriceListItemDto),
    __metadata("design:type", Array)
], UpdatePriceListDto.prototype, "items", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], UpdatePriceListDto.prototype, "removeProductIds", void 0);
class SelectInvoicesDto {
}
exports.SelectInvoicesDto = SelectInvoicesDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], SelectInvoicesDto.prototype, "invoiceIds", void 0);
class UpdatePartnerVehicleDto {
}
exports.UpdatePartnerVehicleDto = UpdatePartnerVehicleDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Object)
], UpdatePartnerVehicleDto.prototype, "cartons", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], UpdatePartnerVehicleDto.prototype, "note", void 0);
class SetItemWeekDto {
}
exports.SetItemWeekDto = SetItemWeekDto;
__decorate([
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], SetItemWeekDto.prototype, "productId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", Object)
], SetItemWeekDto.prototype, "priceListId", void 0);
class PostItemsDto {
}
exports.PostItemsDto = PostItemsDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(DAY, { message: 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD' }),
    __metadata("design:type", String)
], PostItemsDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    __metadata("design:type", String)
], PostItemsDto.prototype, "note", void 0);
class SelectManifestsDto {
}
exports.SelectManifestsDto = SelectManifestsDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayNotEmpty)(),
    (0, class_validator_1.IsString)({ each: true }),
    __metadata("design:type", Array)
], SelectManifestsDto.prototype, "manifestIds", void 0);
class ShippingAmountDto {
}
exports.ShippingAmountDto = ShippingAmountDto;
__decorate([
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], ShippingAmountDto.prototype, "amount", void 0);
//# sourceMappingURL=settlement.dto.js.map