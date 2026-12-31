import { CanActivate, ExecutionContext, HttpException, Injectable, UnauthorizedException } from '@nestjs/common';
import { publicUrl } from './mcp.config';
import { OauthService } from './oauth.service';

const PER_MINUTE = 120;

/**
 * تصريح Claude. هو نص عشوائي وليس JWT، فـ JwtAuthGuard يرفضه على كل مسار آخر —
 * ومنها تأكيد الحركات — وتوكن الموقع لا يعمل هنا.
 */
@Injectable()
export class McpGuard implements CanActivate {
  private hits = new Map<number, { from: number; count: number }>();

  constructor(private oauth: OauthService) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const http = ctx.switchToHttp();
    const req = http.getRequest();
    const token = /^Bearer (\S+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const user = token ? await this.oauth.userOf(token) : null;
    if (!user) {
      http.getResponse().setHeader('WWW-Authenticate',
        `Bearer resource_metadata="${publicUrl()}/.well-known/oauth-protected-resource/api/mcp", scope="dafater"`);
      throw new UnauthorizedException();
    }
    this.limit(user.intId);
    req.user = user;
    return true;
  }

  // لكل مستخدم: طلبات Claude تأتي من عناوين IP مشتركة
  private limit(id: number, now = Date.now()) {
    const h = this.hits.get(id);
    if (!h || now - h.from > 60_000) { this.hits.set(id, { from: now, count: 1 }); return; }
    if (++h.count > PER_MINUTE) throw new HttpException('عدد الطلبات كبير. انتظر دقيقة ثم حاول مرة أخرى', 429);
  }
}
