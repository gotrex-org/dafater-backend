import { IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class CreateClosingDto {
  @IsString() treasuryId!: string;
  /** المبلغ الموجود فعلاً */
  @IsNumber({}, { message: 'اكتب المبلغ الموجود معك' }) @Min(0, { message: 'المبلغ غير صحيح' }) actual!: number;
  /** بصمة الأرقام التي راجعها المستخدم: لو تغيّر شيء بعدها يُرفض التقفيل */
  @IsString() seen!: string;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
