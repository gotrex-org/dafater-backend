import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { DeleteRequestsController } from './delete-requests.controller';
import { DeleteRequestsService } from './delete-requests.service';
import { DeleteApprovalInterceptor } from './delete-approval.interceptor';

@Module({
  controllers: [DeleteRequestsController],
  providers: [DeleteRequestsService, { provide: APP_INTERCEPTOR, useClass: DeleteApprovalInterceptor }],
})
export class DeleteRequestsModule {}
