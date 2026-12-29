import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { SESSION_IDLE_MS, SESSION_MAX_MS, SESSION_TOUCH_MS } from './session';

export interface JwtPayload {
  sub: string;
  name: string;
  admin: boolean;
  ver: number;
  role?: string;
  sid?: string; // جلسة الدخول (Session.id)
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private prisma: PrismaService,
    config: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
      algorithms: ['HS256'],
      issuer: config.get<string>('JWT_ISSUER', 'dafater-api'),
      audience: config.get<string>('JWT_AUDIENCE', 'dafater-app'),
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { uid: payload.sub },
      include: { party: { select: { uid: true, id: true, name: true } }, partner: { select: { id: true } } },
    });
    if (!user) throw new UnauthorizedException();
    if (payload.ver !== user.tokenVersion) throw new UnauthorizedException('انتهت صلاحية الجلسة');

    // الجلسة على السيرفر: خروج، أو خمول، أو أقصى مدة — التوكن نفسه ما بقاش كفاية.
    // توكن قديم من غير sid (قبل الجلسات) بيترفض، فالمستخدم يدخل تاني مرة واحدة.
    if (!payload.sid) throw new UnauthorizedException('انتهت صلاحية الجلسة');
    const session = await this.prisma.session.findUnique({ where: { id: payload.sid } });
    const now = Date.now();
    if (
      !session || session.userId !== user.id || session.revokedAt ||
      now - session.lastSeenAt.getTime() > SESSION_IDLE_MS ||
      now - session.createdAt.getTime() > SESSION_MAX_MS
    ) {
      if (session && !session.revokedAt) {
        await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } }).catch(() => undefined);
      }
      throw new UnauthorizedException('انتهت صلاحية الجلسة');
    }
    if (now - session.lastSeenAt.getTime() > SESSION_TOUCH_MS) {
      await this.prisma.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    }

    return {
      sid: session.id,
      id: user.uid,
      intId: user.id,
      name: user.name,
      admin: user.admin,
      isPrimary: user.isPrimary,
      views: user.views,
      ledgerPartyIds: user.ledgerPartyIds ?? [],
      treasuryIds: user.treasuryIds ?? [],
      notifyTreasuryIds: user.notifyTreasuryIds ?? [],
      closeTreasuryIds: user.closeTreasuryIds ?? [],
      role: user.role,
      partyId: user.party?.uid,
      partyIntId: user.party?.id,
      partyName: user.party?.name,
      // مربوط باسم في التصفية — قسم التصفية بيظهر له (شوف SettlementViewerGuard)
      settlementLinked: !!user.partner,
    };
  }
}
