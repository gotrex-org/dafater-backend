import { Module } from '@nestjs/common';
import { SettlementController } from './settlement.controller';
import { SettlementRepository } from './settlement.repository';
import { SettlementItemsRepository } from './settlement-items.repository';
import { SettlementLedgerRepository } from './settlement-ledger.repository';
import { SettlementService } from './settlement.service';
import { SettlementTrucks } from './settlement-trucks';

@Module({
  providers: [SettlementRepository, SettlementItemsRepository, SettlementLedgerRepository, SettlementTrucks, SettlementService],
  exports: [SettlementService],
  controllers: [SettlementController],
})
export class SettlementModule {}
