import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PartyNotifier } from './party-notifier';
import { PushController } from './push.controller';
import { PushDispatcher } from './push.dispatcher';
import { PushService } from './push.service';
import { RequestTracker, RequestTrackerInterceptor } from './request-tracker';
import { WatchersSync } from './watchers.sync';

@Module({
  controllers: [PushController, NotificationsController],
  providers: [
    PushService, NotificationsService, PartyNotifier, PushDispatcher, RequestTracker, WatchersSync,
    { provide: APP_INTERCEPTOR, useClass: RequestTrackerInterceptor },
  ],
})
export class PushModule {}
