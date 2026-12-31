import { BadRequestException, Body, Controller, Get, Header, HttpCode, HttpException, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { randomUUID } from 'crypto';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ApproveDto } from './dto/mcp.dto';
import { publicUrl, resourceUrl, webUrl } from './mcp.config';
import { redirectAllowed } from './oauth-rules';
import { OauthService } from './oauth.service';

/** ما يقرؤه Claude ليعرف أين يدخل. خارج `/api` لأن المواصفة تحدد المسار (main.ts وnginx.conf). */
@Public()
@Controller('.well-known')
export class OauthDiscoveryController {
  @Get(['oauth-protected-resource', 'oauth-protected-resource/api/mcp'])
  resource() {
    return {
      resource: resourceUrl(),
      authorization_servers: [publicUrl()],
      scopes_supported: ['dafater'],
      bearer_methods_supported: ['header'],
    };
  }

  @Get('oauth-authorization-server')
  server() {
    const base = `${publicUrl()}/api/mcp/oauth`;
    return {
      issuer: publicUrl(),
      authorization_endpoint: `${webUrl()}/connect`,
      token_endpoint: `${base}/token`,
      registration_endpoint: `${base}/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['dafater'],
    };
  }
}

@Controller('mcp/oauth')
export class OauthController {
  constructor(private service: OauthService) {}

  // لا يُحفظ شيء: العنوان يُراجع عند الموافقة، والكود مربوط بالـ client_id نفسه
  @Public()
  @Post('register')
  register(@Body() body: any) {
    const uris = body?.redirect_uris;
    if (!Array.isArray(uris) || !uris.length || !uris.every(redirectAllowed)) {
      throw new BadRequestException({ error: 'invalid_redirect_uri' });
    }
    return {
      client_id: randomUUID(),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: 'Claude',
      redirect_uris: uris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    };
  }

  // الأخطاء بصيغة OAuth كما هي، لأن الفلتر العام يغيّر شكلها وClaude يعتمد عليها
  @Public()
  @Post('token')
  async token(@Body() body: any, @Res() res: Response) {
    res.setHeader('Cache-Control', 'no-store');
    try {
      res.status(200).json(await this.service.token(body));
    } catch (e) {
      if (e instanceof HttpException) res.status(e.getStatus()).json(e.getResponse());
      else res.status(500).json({ error: 'server_error' });
    }
  }

  // من شاشة دفاتر، بدخول الموقع العادي (بدون @Public)
  @Post('approve')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  approve(@Body() dto: ApproveDto, @CurrentUser() user: any) {
    return this.service.approve(dto, user.intId);
  }
}
