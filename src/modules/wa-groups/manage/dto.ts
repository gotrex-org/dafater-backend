import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, Matches, MaxLength, Min, ValidateNested } from 'class-validator';

export const RECORD_TYPES = ['MANIFEST', 'PURCHASE', 'ADJUSTMENT', 'NONE'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** بدون رقم: الربط بتصوير الكود */
export class LinkDto { @IsOptional() @IsString() @MaxLength(40) phone?: string }

export class AddGroupDto { @IsString() @IsNotEmpty({ message: 'اكتب اسم الجروب' }) @MaxLength(100) name: string }

export class UpdateGroupDto {
  @IsOptional() @IsString() @IsNotEmpty({ message: 'اكتب اسم الجروب' }) @MaxLength(100) name?: string;
  @IsOptional() @IsString() warehouseId?: string | null;
  @IsOptional() @IsString() @MaxLength(10_000, { message: 'التعليمات أطول من المسموح' }) instructions?: string;
  @IsOptional() @IsIn(RECORD_TYPES) recordIn?: RecordType;
  @IsOptional() @IsIn(RECORD_TYPES) recordOut?: RecordType;
}

export class PeriodDto {
  @Matches(DAY, { message: 'التاريخ غير صحيح' }) from: string;
  @Matches(DAY, { message: 'التاريخ غير صحيح' }) to: string;
}

export class GroupMessagesDto {
  @IsOptional() @IsIn(['goods', 'unclear', 'open']) show?: 'goods' | 'unclear' | 'open';
  @IsOptional() @IsString() before?: string;
}

export class MovementDto {
  /** ترتيب الحركة قبل التعديل. بدونه = أضافها المستخدم */
  @IsOptional() @IsInt() @Min(0) was?: number;
  @IsIn(['IN', 'OUT'], { message: 'اختر: نزل أو اترفع' }) direction: 'IN' | 'OUT';
  @IsOptional() @IsString() productId?: string | null;
  @IsString() @IsNotEmpty({ message: 'اكتب الصنف' }) @MaxLength(200) item: string;
  @IsNumber({}, { message: 'اكتب الكمية' }) @IsPositive({ message: 'الكمية يجب أن تكون أكبر من صفر' }) qty: number;
  @IsOptional() @IsString() @MaxLength(40) unit?: string | null;
  @IsOptional() @IsNumber({}, { message: 'السعر غير صحيح' }) @Min(0, { message: 'السعر غير صحيح' }) price?: number | null;
  @IsOptional() @IsString() @MaxLength(60) vehicleNo?: string | null;
  @IsOptional() @IsString() @MaxLength(120) partyName?: string | null;
}

export class ReadingDto {
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => MovementDto) movements: MovementDto[];
  @IsOptional() @IsString() @MaxLength(2000) typed?: string;
  @IsOptional() @IsString() @MaxLength(40) docNo?: string | null;
  @IsOptional() @Matches(DAY, { message: 'تاريخ الإذن غير صحيح' }) docDate?: string | null;
  @IsOptional() @IsNumber({}, { message: 'إجمالي الورقة غير صحيح' }) @Min(0, { message: 'إجمالي الورقة غير صحيح' }) docTotal?: number | null;
}

export class SaveReadingDto extends ReadingDto {
  /** القواعد التي اختار لها المستخدم «دائماً» */
  @IsArray() @IsString({ each: true }) learn: string[];
}

export class RecordDto {
  @IsIn(['IN', 'OUT']) direction: 'IN' | 'OUT';
  @IsIn(RECORD_TYPES) type: RecordType;
  @IsOptional() @IsArray() @IsString({ each: true }) uids?: string[];
  /** نفس الاختيار لكل ما بعده */
  @IsOptional() @IsBoolean() always?: boolean;
}

export class NoteDto { @IsString() @IsNotEmpty({ message: 'اكتب ما تريد أن يتعلمه' }) @MaxLength(600) text: string }
