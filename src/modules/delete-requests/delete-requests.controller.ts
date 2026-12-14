import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { PrimaryGuard } from '../../auth/guards/primary.guard';
import { DeleteRequestsService } from './delete-requests.service';

@Controller('delete-requests')
@UseGuards(PrimaryGuard)
export class DeleteRequestsController {
  constructor(private service: DeleteRequestsService) {}

  @Get()
  list() { return this.service.list(); }

  @Post(':uid/approve')
  approve(@Param('uid') uid: string, @Req() req: any, @Body() body: { mode?: 'cascade' | 'archive' }) {
    const mode = body?.mode === 'cascade' || body?.mode === 'archive' ? body.mode : undefined;
    return this.service.approve(uid, req.headers?.authorization, mode);
  }

  @Post(':uid/reject')
  reject(@Param('uid') uid: string) { return this.service.reject(uid); }
}
