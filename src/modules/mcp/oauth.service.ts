import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AUTH_USER_INCLUDE, SessionUser, toAuthUser } from '../../auth/auth-user';
import { ACCESS_MS, CODE_MS, REFRESH_MS } from './mcp.config';
import { mcpAllowed, pkceMatches, redirectAllowed, secret, sha256 } from './oauth-rules';
import { ApproveDto } from './dto/mcp.dto';

const invalidGrant = () => new BadRequestException({ error: 'invalid_grant' });

@Injectable()
export class OauthService {
  constructor(private prisma: PrismaService) {}

  /** موافقة المستخدم من شاشة دفاتر: كود لمرة واحدة، مربوط بنفس العنوان ونفس الـ challenge. */
  async approve(dto: ApproveDto, userId: number): Promise<{ redirect: string }> {
    if (!redirectAllowed(dto.redirectUri)) throw new BadRequestException('رابط الربط غير صحيح. ابدأ الربط من Claude مرة أخرى');
    if (!await this.allowed(userId)) throw new ForbiddenException('ربط Claude غير مفعّل لهذا الحساب');
    const code = secret();
    await this.prisma.mcpCode.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await this.prisma.mcpCode.create({
      data: {
        hash: sha256(code), userId, clientId: dto.clientId, redirectUri: dto.redirectUri,
        challenge: dto.codeChallenge, expiresAt: new Date(Date.now() + CODE_MS),
      },
    });
    const url = new URL(dto.redirectUri);
    url.searchParams.set('code', code);
    if (dto.state) url.searchParams.set('state', dto.state);
    return { redirect: url.toString() };
  }

  async token(body: Record<string, unknown>) {
    if (body?.grant_type === 'authorization_code') return this.fromCode(body);
    if (body?.grant_type === 'refresh_token') return this.refresh(body);
    throw new BadRequestException({ error: 'unsupported_grant_type' });
  }

  private async fromCode(body: Record<string, unknown>) {
    const hash = sha256(String(body.code ?? ''));
    const row = await this.prisma.mcpCode.findUnique({ where: { hash }, include: { user: true } });
    if (!row) throw invalidGrant();
    // الحذف هو الحجز: من طلبين بنفس الكود، واحد فقط يحذف الصف
    const claimed = await this.prisma.mcpCode.deleteMany({ where: { hash } });
    if (
      !claimed.count || row.expiresAt < new Date() || row.clientId !== body.client_id ||
      row.redirectUri !== body.redirect_uri || !pkceMatches(body.code_verifier, row.challenge) || !await this.allowed(row.userId)
    ) throw invalidGrant();
    const t = this.issue();
    await this.prisma.mcpGrant.deleteMany({ where: { refreshExpiresAt: { lt: new Date() } } });
    await this.prisma.mcpGrant.create({
      data: { userId: row.userId, clientId: row.clientId, tokenVersion: row.user.tokenVersion, ...t.stored },
    });
    return t.response;
  }

  private async refresh(body: Record<string, unknown>) {
    const refreshHash = sha256(String(body.refresh_token ?? ''));
    const row = await this.prisma.mcpGrant.findUnique({ where: { refreshHash }, include: { user: true } });
    if (!row || row.clientId !== body.client_id || row.refreshExpiresAt < new Date()
      || row.tokenVersion !== row.user.tokenVersion || !await this.allowed(row.userId)) throw invalidGrant();
    const t = this.issue();
    const swapped = await this.prisma.mcpGrant.updateMany({ where: { id: row.id, refreshHash }, data: t.stored });
    if (!swapped.count) throw invalidGrant();
    return t.response;
  }

  /** صاحب التصريح بصلاحياته الحالية، أو null. الصلاحيات تُقرأ مع كل طلب. */
  async userOf(accessToken: string): Promise<SessionUser | null> {
    const row = await this.prisma.mcpGrant.findUnique({
      where: { accessHash: sha256(accessToken) }, include: { user: { include: AUTH_USER_INCLUDE } },
    });
    if (!row || row.accessExpiresAt < new Date()) return null;
    if (row.tokenVersion !== row.user.tokenVersion || !await this.allowed(row.userId)) return null;
    return toAuthUser(row.user);
  }

  private async allowed(userId: number) {
    return mcpAllowed(userId, await this.prisma.user.findMany({ select: { id: true, name: true, role: true } }));
  }

  private issue() {
    const access = secret();
    const refresh = secret();
    const now = Date.now();
    return {
      stored: {
        accessHash: sha256(access), accessExpiresAt: new Date(now + ACCESS_MS),
        refreshHash: sha256(refresh), refreshExpiresAt: new Date(now + REFRESH_MS),
      },
      response: { access_token: access, token_type: 'Bearer', expires_in: ACCESS_MS / 1000, refresh_token: refresh, scope: 'dafater' },
    };
  }
}
