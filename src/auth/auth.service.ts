import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { seesTasks } from '../modules/daily-tasks/tasks-access';
import { linksWa } from '../modules/wa-groups/wa-access';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { SESSION_MAX_MS } from './session';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
  ) {}

  // نبضة "أونلاين" — بيحدّث آخر ظهور للمستخدم الحالي (بينده كل دقيقة من الواجهة).
  async heartbeat(uid: string) {
    await this.prisma.user.update({ where: { uid }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    return { ok: true };
  }

  async staffNames(): Promise<string[]> {
    const list = await this.prisma.user.findMany({ where: { role: 'STAFF' }, orderBy: { id: 'asc' }, select: { name: true } });
    return list.map((u) => u.name);
  }

  async listLoginUsers() {
    const users = await this.prisma.user.findMany({
      select: { uid: true, name: true, admin: true },
      orderBy: { createdAt: 'asc' },
    });
    return users;
  }

  // الخروج بيقفل الجلسة على السيرفر — التوكن ما يشتغلش تاني حتى لو فيه نسخة منه في أي مكان.
  async logout(sid: string | undefined) {
    if (sid) await this.prisma.session.updateMany({ where: { id: sid, revokedAt: null }, data: { revokedAt: new Date() } });
    return { ok: true };
  }

  async login(dto: LoginDto, userAgent?: string) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
      include: { party: { select: { uid: true, name: true } }, partner: { select: { id: true } } },
    });
    const ok = user && await bcrypt.compare(dto.password, user.pinHash);
    if (!user || !ok) throw new UnauthorizedException('اسم المستخدم أو كلمة المرور غير صحيحة');

    await this.prisma.user.update({ where: { id: user.id }, data: { lastSeenAt: new Date() } }).catch(() => undefined);

    // كل دخول جلسة جديدة على السيرفر — الخروج والخمول وأقصى مدة بيتحسبوا عليها (jwt.strategy).
    const session = await this.prisma.session.create({
      data: { userId: user.id, userAgent: userAgent?.slice(0, 300) ?? null },
    });
    // التوكن ما يعيشش أكتر من أقصى مدة للجلسة.
    const token = await this.jwt.signAsync(
      { sub: user.uid, name: user.name, admin: user.admin, ver: user.tokenVersion, role: user.role, sid: session.id },
      { expiresIn: Math.floor(SESSION_MAX_MS / 1000) },
    );

    return {
      token,
      user: {
        id: user.uid,
        name: user.name,
        admin: user.admin,
        isPrimary: user.isPrimary,
        views: user.views,
        ledgerPartyIds: user.ledgerPartyIds ?? [],
        treasuryIds: user.treasuryIds ?? [],
        notifyTreasuryIds: user.notifyTreasuryIds ?? [],
        closeTreasuryIds: user.closeTreasuryIds ?? [],
        role: user.role,
        settlementLinked: !!user.partner,
        seesTasks: seesTasks(user),
        linksWa: linksWa(user),
        ...(user.party ? { partyId: user.party.uid, partyName: user.party.name } : {}),
      },
    };
  }
}
