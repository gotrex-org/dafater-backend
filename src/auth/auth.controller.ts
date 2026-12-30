import { Body, Controller, Get, Headers, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public()
  @Get('users')
  loginUsers() {
    return this.auth.listLoginUsers();
  }

  // brute-force protection: max 5 login attempts per minute per IP
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  login(@Body() dto: LoginDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.login(dto, userAgent);
  }

  @Get('me')
  me(@CurrentUser() user: any) {
    // رقم الجلسة داخلي — ما بيرجعش للواجهة
    const { sid, ...rest } = user ?? {};
    return rest;
  }

  // ترتيب الموظفين: منه لون كل مستخدم في سجل النشاط والخزنة (frontend/src/lib/userColor.ts)
  @Get('staff')
  staff(@CurrentUser() user: any) {
    const sees = user?.admin || ['audit', 'treasury'].some((v) => user?.views?.includes(v));
    return sees && user.role === 'STAFF' ? this.auth.staffNames() : [];
  }

  // الخروج: قفل الجلسة على السيرفر
  @Post('logout')
  logout(@CurrentUser() user: any) {
    return this.auth.logout(user?.sid);
  }

  // نبضة أونلاين — بتحدّث آخر ظهور للمستخدم الحالي
  @Post('heartbeat')
  heartbeat(@CurrentUser('id') uid: string) {
    return this.auth.heartbeat(uid);
  }
}
