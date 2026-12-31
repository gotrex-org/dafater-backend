import { Controller, Delete, Get, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { McpGuard } from './mcp.guard';
import { McpServerFactory } from './mcp.server';

// @Public يلغي دخول الموقع هنا فقط، وMcpGuard يطلب تصريح Claude بدلاً منه
@Public()
@UseGuards(McpGuard)
@Throttle({ default: { limit: 600, ttl: 60_000 } })
@Controller('mcp')
export class McpController {
  constructor(private factory: McpServerFactory) {}

  /** بدون جلسات: كل طلب مستقل، فإعادة تشغيل السيرفر لا تقطع الربط. */
  @Post()
  async handle(@Req() req: Request, @Res() res: Response, @CurrentUser() user: any) {
    const server = this.factory.create(user);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { void transport.close(); void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }

  @Get()
  stream(@Res() res: Response) { this.notAllowed(res); }

  @Delete()
  end(@Res() res: Response) { this.notAllowed(res); }

  private notAllowed(res: Response) {
    res.status(405).setHeader('Allow', 'POST').json({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed' }, id: null });
  }
}
