import type { FifoResult } from '../../common/usd-fifo';
import { Injectable } from '@nestjs/common';
import { BalancesRepository } from './balances.repository';

@Injectable()
export class BalancesService {
  constructor(private repo: BalancesRepository) {}

  partyBalance(partyId: number) { return this.repo.partyBalance(partyId); }
  partyBalanceMulti(partyIds: number[]) { return this.repo.partyBalanceMulti(partyIds); }
  allPartyBalances() { return this.repo.allPartyBalances(); }
  avgExchangeRateByParty() { return this.repo.avgExchangeRateByParty(); }
  treasuryBalance(treasuryId: number) { return this.repo.treasuryBalance(treasuryId); }
  allTreasuryBalances() { return this.repo.allTreasuryBalances(); }
  /** من غير مخزن = الإجمالي الموجود في كل المخازن */
  stockOf(productId: number, warehouseId?: number) { return this.repo.stockOf(productId, warehouseId); }
  unitCost(productId: number, fifo?: FifoResult) { return this.repo.unitCost(productId, fifo); }
  saleCosting(productId: number, fifo?: FifoResult) { return this.repo.saleCosting(productId, fifo); }
  usdFifo(before?: Date) { return this.repo.usdFifo(before); }
  warehouseStock(warehouseId: number) { return this.repo.warehouseStock(warehouseId); }
  warehouseValue(warehouseId: number) { return this.repo.warehouseValue(warehouseId); }
  warehouseValues() { return this.repo.warehouseValues(); }
  totalInventoryValue() { return this.repo.totalInventoryValue(); }
}
