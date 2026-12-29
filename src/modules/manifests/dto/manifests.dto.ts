import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsIn, IsNumber, IsOptional, IsString, Min, ValidateNested } from 'class-validator';

// مصدر العربية — OURS بتكمّل السلسلة (كشف سائق + تخليص وجمارك)،
// و CLIENT_OFFICE مكتب شحن تابع للعميل (اسم بس).
export type VehicleSourceDto = 'OURS' | 'CLIENT_OFFICE';
const VEHICLE_SOURCES: VehicleSourceDto[] = ['OURS', 'CLIENT_OFFICE'];

export class ManifestItemDto {
  @IsString() name: string;
  @IsNumber() qty: number;
}
export type ShiftMode = 'AUTO' | 'MANUAL' | 'NONE';

/** تحميل وشفتنة العربية من كشفها (common/manifest-costs.ts). */
export class ManifestCostsDto {
  // مبلغ التحميل على حساب العمالة، صفر = بدون تحميل
  @IsOptional() @IsNumber() @Min(0) loadingAmount?: number;
  // AUTO يتبع بند الشفتنة في الفاتورة · MANUAL عدد مكتوب · NONE بدون شفتنة
  @IsOptional() @IsIn(['AUTO', 'MANUAL', 'NONE']) shiftMode?: ShiftMode;
  @IsOptional() @IsNumber() @Min(0) shiftCartons?: number;
  @IsOptional() @IsNumber() @Min(0) shiftPrice?: number; // تكلفة الكرتونة
  @IsOptional() @IsNumber() @Min(0) shiftLabor?: number; // عمالة الكرتونة
}

export class CreateManifestDto extends ManifestCostsDto {
  @IsOptional() @IsString() no?: string; // auto-numbered sequentially when omitted
  @IsDateString() date: string;
  @IsString() clientName: string;
  @IsOptional() @IsString() invoiceId?: string;
  // أو عملية بيع خارجي (uid) بدل الفاتورة — الكشف بيتربط بواحد منهم بس.
  @IsOptional() @IsString() dealId?: string;
  @IsOptional() @IsString() vehicleNo?: string;
  @IsOptional() @IsString() vehicleLabel?: string; // مسمّى العربية
  @IsOptional() @IsString() trailerNo?: string;
  @IsOptional() @IsString() driverName?: string;
  @IsOptional() @IsString() driverPhone?: string;
  @IsOptional() @IsString() driverNID?: string;
  @IsOptional() @IsString() clearingAgent?: string;
  @IsOptional() @IsIn(VEHICLE_SOURCES) vehicleSource?: VehicleSourceDto;
  @IsOptional() @IsString() shippingOffice?: string; // لما تكون العربية من مكتب العميل
  @IsOptional() @IsString() note?: string;
  @IsArray() @ValidateNested({ each: true }) @Type(() => ManifestItemDto) items: ManifestItemDto[];
}

export class UpdateManifestDto extends ManifestCostsDto {
  @IsOptional() @IsDateString() date?: string;
  @IsOptional() @IsString() clientName?: string;
  // ربط العربية بفاتورة (uid) — سلسلة فاضية معناها فك الربط. الربط هو اللي بيخلّي
  // العربية تظهر كتاب جوّه الفاتورة.
  @IsOptional() @IsString() invoiceId?: string;
  // عملية بيع خارجي (uid) — سلسلة فاضية = فك الربط. ربط واحد منهم بيفك التاني.
  @IsOptional() @IsString() dealId?: string;
  @IsOptional() @IsString() vehicleNo?: string;
  @IsOptional() @IsString() vehicleLabel?: string; // مسمّى العربية
  @IsOptional() @IsString() trailerNo?: string;
  @IsOptional() @IsString() driverName?: string;
  @IsOptional() @IsString() driverPhone?: string;
  @IsOptional() @IsString() driverNID?: string;
  @IsOptional() @IsString() clearingAgent?: string;
  @IsOptional() @IsIn(VEHICLE_SOURCES) vehicleSource?: VehicleSourceDto;
  @IsOptional() @IsString() shippingOffice?: string;
  @IsOptional() @IsString() note?: string;
  @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ManifestItemDto) items?: ManifestItemDto[];
}

// مصروف شحن على عربية من صفحة «الشحن»: تحميل/شفتنة/تطريد/مصاريف، يخرج من خزنة.
export class ShippingExpenseDto {
  @IsIn(['LOADING', 'SHIFTING', 'EVICTION', 'OTHER']) shipKind: 'LOADING' | 'SHIFTING' | 'EVICTION' | 'OTHER';
  @IsNumber() amount: number;
  @IsDateString() date: string;
  // بدون خزنة مع onAccount (التحميل فقط): يترحّل رصيداً على حساب «العمالة».
  @IsOptional() @IsString() treasuryId?: string;
  @IsOptional() @IsBoolean() onAccount?: boolean;
  @IsOptional() @IsString() note?: string;
}

// تسجيل رصيد كراتين: من خزنة، أو عميل/مورد دفع لمورد الكراتين مباشرة (partyId).
export class CartonsTopupDto {
  @IsNumber() amount: number;
  @IsDateString() date: string;
  @IsOptional() @IsString() treasuryId?: string;
  @IsOptional() @IsString() partyId?: string;
  @IsOptional() @IsString() note?: string;
}

// سداد من رصيد «العمالة» من خزنة بالجنيه.
export class LoadingPaymentDto {
  @IsNumber() amount: number;
  @IsDateString() date: string;
  @IsString() treasuryId: string;
  @IsOptional() @IsString() note?: string;
}
