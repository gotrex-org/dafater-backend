import { Type } from 'class-transformer';
import {
  ArrayNotEmpty, IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, Matches, Max, Min,
  ValidateNested,
} from 'class-validator';

/**
 * تاريخ يوم فقط. `@IsISO8601` كانت تقبل وقتاً أيضاً، فتمر فترتان بنفس اليوم
 * وساعات مختلفة على قيد الـ unique، وتُسعَّر فواتير اليوم من قائمتين مختلفتين.
 * الصيغة ثابتة هنا، والخدمة تطبّعها إلى منتصف ليل UTC.
 */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export class PartnerUpsertDto {
  @IsOptional() @IsString() name?: string;
  /** CAPITAL = برأس المال · FIXED = تصفية ثابتة (مبلغ للوحدة) */
  @IsOptional() @IsIn(['CAPITAL', 'FIXED']) shareBasis?: 'CAPITAL' | 'FIXED';
  /** تصفية الشحن (خيار مع أي طريقة): عربيات بمبلغ نقدي لكل عربية، زي الأصناف */
  @IsOptional() @IsBoolean() shippingEnabled?: boolean;
  /** برأس المال: رأس ماله الافتتاحي بالجنيه */
  @IsOptional() @IsNumber() @Min(0) capital?: number;
  /** برأس المال: مصروف التشغيل للكرتونة */
  @IsOptional() @IsNumber() @Min(0) cartonExpense?: number;
  /** uids موردي الشريك. قائمة فارغة = لا يوجد مورد، فلا أصناف تُحسب. */
  @IsOptional() @IsArray() @IsString({ each: true }) supplierIds?: string[];
  /** uid حساب الشريك — صاحبه يرى هذه التصفية فقط */
  @IsOptional() @IsString() userId?: string | null;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsString() note?: string;
}

/**
 * إضافة أو نقص رأس مال على القديم. المبلغ الموجب إضافة والسالب نقص، ولذلك
 * بدون `@Min` — والقيمة صفر مرفوضة في الخدمة.
 */
export class CapitalMovementDto {
  @Matches(DAY, { message: 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD' })
  date: string;
  @IsNumber() amount: number;
  @IsOptional() @IsString() note?: string;
  /** التصفية الثابتة: الخزنة، أو `settle` = تسوية على حسابه من غير خزنة */
  @IsOptional() @IsString() treasuryId?: string;
  @IsOptional() @IsBoolean() settle?: boolean;
}

export class ItemRefDto {
  @IsString() invoiceId: string;
  @IsString() productId: string;
  /** 'deal' = الصنف من بيع خارجي، وبدونه من فاتورة شراء */
  @IsOptional() @IsIn(['invoice', 'deal']) kind?: 'invoice' | 'deal';
  /** كمية معينة من الصنف في المستند — بدونها كل الكمية */
  @IsOptional() @IsNumber() @Min(0) qty?: number;
}

/** تعديل الكمية المختارة من الصنف — null أو بدون = كل الكمية. للمالك فقط، وقبل الترحيل. */
export class ItemQtyDto {
  @IsOptional() @IsNumber() @Min(0) qty?: number | null;
}

/** أصناف من فواتير الشراء للتصفية الثابتة — (فاتورة، صنف). */
export class SelectItemsDto {
  @IsArray() @ArrayNotEmpty() @ValidateNested({ each: true }) @Type(() => ItemRefDto)
  items: ItemRefDto[];
}

/** المبلغ للوحدة أو النسبة — واحد منهم. كتابته موافقة على الصنف. */
export class FixedRateDto {
  @IsOptional() @IsNumber() @Min(0) rate?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) percent?: number;
}

/** تعديل صنف من الأرشيف: الكمية (بدونها = كل المتاح) مع المبلغ للوحدة أو النسبة. */
export class PostedItemDto extends FixedRateDto {
  @IsOptional() @IsNumber() @Min(0) qty?: number | null;
}

/** دفعة تسلّمها الاسم من مستحقه — تنزل في كشف حسابه. */
export class PartnerPaymentDto {
  @Matches(DAY, { message: 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD' })
  date: string;
  @IsNumber() @Min(0) amount: number;
  @IsOptional() @IsString() note?: string;
  /** التصفية الثابتة: الخزنة اللي السحب خارج منها (إجبارية هناك) */
  @IsOptional() @IsString() treasuryId?: string;
}

export class CreatePartnerDto extends PartnerUpsertDto {
  @IsString() name: string;
}

/** سطر واحد في قايمة أسعار الأسبوع: الصنف وسعر شرائه من المورد. */
export class PriceListItemDto {
  @IsString() productId: string;
  @IsNumber() @Min(0) price: number;
}

export class CreatePriceListDto {
  /** المورد اللي القايمة دي ليه — مطلوب لو الاسم مربوط بأكتر من مورد */
  @IsOptional() @IsString() supplierId?: string;

  @Matches(DAY, { message: 'يجب أن يكون تاريخ البداية بصيغة YYYY-MM-DD' })
  weekStart: string;

  @Matches(DAY, { message: 'يجب أن يكون تاريخ النهاية بصيغة YYYY-MM-DD' })
  weekEnd: string;
  @IsOptional() @IsString() note?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => PriceListItemDto)
  items: PriceListItemDto[];
}

/**
 * تعديل قايمة. `items` بتـ upsert الأصناف المبعوتة بس ومابتمسحش الباقي —
 * عشان تعديل سعر صنف ما يضيفش أسعار لأصناف كانت مستبعدة بالقصد.
 * `removeProductIds` بتشيل أصناف صريحة.
 */
export class UpdatePriceListDto {
  @IsOptional() @Matches(DAY, { message: 'يجب أن يكون تاريخ البداية بصيغة YYYY-MM-DD' })
  weekStart?: string;

  @IsOptional() @Matches(DAY, { message: 'يجب أن يكون تاريخ النهاية بصيغة YYYY-MM-DD' })
  weekEnd?: string;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PriceListItemDto)
  items?: PriceListItemDto[];
  @IsOptional() @IsArray() @IsString({ each: true }) removeProductIds?: string[];
}

/**
 * تعليم فواتير معيّنة كداخلة في تصفية الاسم: فواتير بيع برأس المال، وفواتير
 * شراء بالتصفية الثابتة.
 */
export class SelectInvoicesDto {
  @IsArray() @ArrayNotEmpty() @IsString({ each: true }) invoiceIds: string[];
}

/** تعديل عربية متعلّم عليها: عدد الكراتين وملاحظة. */
export class UpdatePartnerVehicleDto {
  /** null = ارجع لمجموع كميات أصناف المورد */
  @IsOptional() @IsNumber() @Min(0) cartons?: number | null;
  @IsOptional() @IsString() note?: string;
}

/** فرض أسبوع على صنف في فاتورة (لما الدفع يتقسم على أسبوعين). */
export class SetItemWeekDto {
  @IsString() productId: string;
  /** null = ارجع لقايمة أسبوع تاريخ الفاتورة */
  @IsOptional() @IsString() priceListId?: string | null;
}

/** ترحيل لكشف الحساب: التاريخ (افتراضي اليوم) وملاحظة. */
export class PostItemsDto {
  @IsOptional() @Matches(DAY, { message: 'يجب أن يكون التاريخ بصيغة YYYY-MM-DD' })
  date?: string;
  @IsOptional() @IsString() note?: string;
}

/** تصفية شحن: كشوف عربيات تدخل تصفية الاسم. */
export class SelectManifestsDto {
  @IsArray() @ArrayNotEmpty() @IsString({ each: true }) manifestIds!: string[];
}

/** تصفية الشحن: المبلغ النقدي للعربية — كتابته هي الموافقة. */
export class ShippingAmountDto {
  @IsNumber() @Min(0) amount!: number;
}
