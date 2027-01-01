import { Module } from '@nestjs/common';
import { WaLinkService } from './link/wa-link.service';
import { GroupsService } from './manage/groups.service';
import { TeachService } from './manage/teach.service';
import { WaGroupsController } from './manage/wa-groups.controller';
import { ReadingService } from './read/reading.service';
import { IngestService } from './receive/ingest.service';

/** link: المتصفح والمزامنة · receive: الحفظ · read: القراءة بـ Claude · manage: الشاشات والتعليم. لا يكتب في الفواتير أو المخزون. */
@Module({ controllers: [WaGroupsController], providers: [WaLinkService, IngestService, ReadingService, GroupsService, TeachService] })
export class WaGroupsModule {}
