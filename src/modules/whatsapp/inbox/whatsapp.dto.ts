import { ArrayNotEmpty, IsArray, IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const STATUSES = ['NEW', 'REVIEWED', 'IGNORED'] as const;
export type Status = (typeof STATUSES)[number];

export class MessagesQueryDto {
  @IsOptional() @IsIn(STATUSES) status?: Status;
  @IsOptional() @IsString() senderId?: string;
  /** قسم معين، أو none للرسائل بدون قسم */
  @IsOptional() @IsString() sectionId?: string;
  @IsOptional() @IsString() from?: string;
  @IsOptional() @IsString() to?: string;
  /** رقم أقدم رسالة معروضة: يرجع ما قبلها */
  @IsOptional() @IsString() before?: string;
  @IsOptional() @IsInt() @Min(1) @Max(100) limit?: number;
  /** رسائل الأرقام غير المسموحة (للمالك فقط) */
  @IsOptional() @IsIn(['true']) blocked?: string;
}

export class SetStatusDto {
  @IsIn(STATUSES, { message: 'حالة الرسالة غير صحيحة' }) status: Status;
}

export class SetSectionDto {
  @IsString({ message: 'اختر القسم' }) @IsNotEmpty({ message: 'اختر القسم' }) sectionId: string;
}

export class CreateSectionDto {
  @IsString({ message: 'اكتب اسم القسم' }) @IsNotEmpty({ message: 'اكتب اسم القسم' }) @MaxLength(80) name: string;
  @IsOptional() @IsString() @MaxLength(10_000, { message: 'التعليمات أطول من المسموح' }) instructions?: string;
  @IsOptional() @IsString() partyId?: string | null;
  @IsOptional() @IsString() warehouseId?: string | null;
}

export class UpdateSectionDto {
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(10_000, { message: 'التعليمات أطول من المسموح' }) instructions?: string;
  @IsOptional() @IsString() partyId?: string | null;
  @IsOptional() @IsString() warehouseId?: string | null;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class CreateSenderDto {
  @IsString({ message: 'اكتب اسم المرسل' }) @IsNotEmpty({ message: 'اكتب اسم المرسل' }) @MaxLength(100) name: string;
  @IsString({ message: 'اختر المخزن' }) @IsNotEmpty({ message: 'اختر المخزن' }) warehouseId: string;
  @IsArray({ message: 'اختر قسماً واحداً على الأقل' }) @ArrayNotEmpty({ message: 'اختر قسماً واحداً على الأقل' }) @IsString({ each: true }) sectionIds: string[];
  @IsOptional() @IsString() phone?: string;
  /** السماح لمرسل رسالة وصلت، حتى لو رقمه مخفي */
  @IsOptional() @IsString() messageId?: string;
}

export class UpdateSenderDto {
  @IsOptional() @IsString() @IsNotEmpty({ message: 'اكتب اسم المرسل' }) @MaxLength(100) name?: string;
  @IsOptional() @IsString() @IsNotEmpty({ message: 'اختر المخزن' }) warehouseId?: string;
  @IsOptional() @IsArray() @ArrayNotEmpty({ message: 'اختر قسماً واحداً على الأقل' }) @IsString({ each: true }) sectionIds?: string[];
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}
