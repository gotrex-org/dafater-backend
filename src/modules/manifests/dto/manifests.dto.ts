import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsDateString, IsIn, IsNumber, IsOptional, IsString, ValidateNested } from 'class-validator';

// مصدر العربية — OURS بتكمّل السلسلة (كشف سائق + تخليص وجمارك)،
// و CLIENT_OFFICE مكتب شحن تابع للعميل (اسم بس).
export type VehicleSourceDto = 'OURS' | 'CLIENT_OFFICE';
const VEHICLE_SOURCES: VehicleSourceDto[] = ['OURS', 'CLIENT_OFFICE'];

export class ManifestItemDto {
  @IsString() name: string;
  @IsNumber() qty: number;
}
export class CreateManifestDto {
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

export class UpdateManifestDto {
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
  // بدون خزنة مع onAccount (التحميل فقط): يترحّل رصيداً على حساب «مصروفات التحميل».
  @IsOptional() @IsString() treasuryId?: string;
  @IsOptional() @IsBoolean() onAccount?: boolean;
  @IsOptional() @IsString() note?: string;
}

// تحميل عربية على حساب «مصروفات التحميل» (رسالة «إضافة تحميل» بعد حفظ الكشف).
export class LoadingDto {
  @IsNumber() amount: number;
  @IsDateString() date: string;
  @IsOptional() @IsString() note?: string;
}

// سداد من رصيد «مصروفات التحميل» من خزنة بالجنيه.
export class LoadingPaymentDto {
  @IsNumber() amount: number;
  @IsDateString() date: string;
  @IsString() treasuryId: string;
  @IsOptional() @IsString() note?: string;
}
