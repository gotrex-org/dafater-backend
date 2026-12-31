import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ApproveDto {
  @IsString() @MinLength(1) @MaxLength(500) clientId: string;
  @IsString() @MaxLength(300) redirectUri: string;
  @IsString() @Matches(/^[A-Za-z0-9\-_]{43}$/) codeChallenge: string;
  @IsOptional() @IsString() @MaxLength(4000) state?: string;
}
