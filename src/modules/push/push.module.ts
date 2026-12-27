import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { PushController } from './push.controller';
import { PushDispatcher } from './push.dispatcher';
import { PushService } from './push.service';
import { RequestTracker, RequestTrackerInterceptor } from './request-tracker';

@Module({
  controllers: [PushController],
  providers: [
    PushService, PushDispatcher, RequestTracker,
    { provide: APP_INTERCEPTOR, useClass: RequestTrackerInterceptor },
  ],
})
export class PushModule {}
