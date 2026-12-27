import { Type } from 'class-transformer';
import { IsBoolean, IsObject, IsOptional, IsString, Matches, MaxLength, ValidateNested } from 'class-validator';

// خدمات الإشعارات المعروفة فقط، حتى لا يُستخدم العنوان لإرسال طلبات من السيرفر لأي مكان
export const PUSH_HOSTS =
  /^https:\/\/(fcm\.googleapis\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)\//;

class PushKeysDto {
  @IsString() @MaxLength(200) p256dh: string;
  @IsString() @MaxLength(100) auth: string;
}

export class SubscribeDto {
  @IsString() @MaxLength(1000) @Matches(PUSH_HOSTS, { message: 'هذا المتصفح لا يدعم الإشعارات' }) endpoint: string;
  @IsObject() @ValidateNested() @Type(() => PushKeysDto) keys: PushKeysDto;
  @IsOptional() @IsBoolean() confirm?: boolean;
}

export class UnsubscribeDto {
  @IsString() @MaxLength(1000) endpoint: string;
}
