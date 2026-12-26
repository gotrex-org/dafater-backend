import { Type } from 'class-transformer';
import { ArrayMinSize, IsArray, IsDateString, IsNumber, IsOptional, IsPositive, IsString, Min, MinLength, ValidateNested } from 'class-validator';

export class ContractorDto {
  @IsString() @MinLength(1) name: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() note?: string;
}

export class UpdateContractorDto {
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() note?: string;
}

/** سطر حمولة: كمية من صنف في فاتورة شراء حقيقية (uid الفاتورة والصنف). */
export class ContractorLoadDto {
  @IsString() invoiceId: string;
  @IsString() productId: string;
  @IsNumber() @IsPositive() qty: number;
}

/** نقلة عربية: مسمّى العربية، حمولتها من فواتير الشراء، والناولون (له على المقاول). */
export class ContractorTripDto {
  @IsDateString() date: string;
  @IsString() @MinLength(1) name: string;
  // الناولون اختياري: نقلة بدون مبلغ تتسجّل بحمولتها، والمبلغ يتكتب بعدين من تعديل النقلة.
  @IsOptional() @IsNumber() @Min(0) amount?: number;
  @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => ContractorLoadDto)
  loads: ContractorLoadDto[];
  @IsOptional() @IsString() note?: string;
}

/** تعديل النقلة: الحقول المبعوتة بس. الحمولة لو اتبعتت بتستبدل القديمة كلها. */
export class UpdateContractorTripDto {
  @IsOptional() @IsDateString() date?: string;
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsNumber() @Min(0) amount?: number;
  @IsOptional() @IsArray() @ArrayMinSize(1) @ValidateNested({ each: true }) @Type(() => ContractorLoadDto)
  loads?: ContractorLoadDto[];
  @IsOptional() @IsString() note?: string;
}

/** دفعة للمقاول من خزنة بالجنيه — بتقلّل اللي له. */
export class PayContractorDto {
  @IsDateString() date: string;
  @IsNumber() @IsPositive() amount: number;
  @IsString() treasuryId: string;
  @IsOptional() @IsString() note?: string;
}

export class ContractorStatementQueryDto {
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}

export class LoadableQueryDto {
  @IsOptional() @IsString() search?: string;
  @IsOptional() @IsString() excludeTrip?: string; // uid نقلة بتتعدل — حمولتها متاحة لها
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
}
