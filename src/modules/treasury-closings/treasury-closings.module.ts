import { Module } from '@nestjs/common';
import { TreasuryClosingsController } from './treasury-closings.controller';
import { TreasuryClosingsService } from './treasury-closings.service';

@Module({ controllers: [TreasuryClosingsController], providers: [TreasuryClosingsService] })
export class TreasuryClosingsModule {}
