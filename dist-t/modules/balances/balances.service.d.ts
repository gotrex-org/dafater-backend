import type { FifoResult } from '../../common/usd-fifo';
import { BalancesRepository } from './balances.repository';
export declare class BalancesService {
    private repo;
    constructor(repo: BalancesRepository);
    partyBalance(partyId: number): Promise<number>;
    partyBalanceMulti(partyIds: number[]): Promise<number>;
    allPartyBalances(): Promise<Record<number, number>>;
    avgExchangeRateByParty(): Promise<Record<number, number>>;
    treasuryBalance(treasuryId: number): Promise<number>;
    allTreasuryBalances(): Promise<{
        balance: number;
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    }[]>;
    stockOf(productId: number, warehouseId?: number): Promise<number>;
    unitCost(productId: number, fifo?: FifoResult): Promise<number>;
    saleCosting(productId: number, fifo?: FifoResult): Promise<{
        lines: Map<number, {
            qty: number;
            cost: number;
            pendingQty: number;
        }>;
        costAt: (d: Date) => number | null;
        avg: number | null;
        avgBefore: (d: Date) => number | null;
        hasPurchases: boolean;
    }>;
    usdFifo(before?: Date): Promise<FifoResult>;
    warehouseStock(warehouseId: number): Promise<{
        productId: string;
        name: string;
        unit: string | null;
        qty: number;
        cost: number;
        value: number;
        purchasePrice: number;
        salePrice: number;
    }[]>;
    warehouseValue(warehouseId: number): Promise<number>;
    warehouseValues(): Promise<Map<number, number>>;
    totalInventoryValue(): Promise<number>;
}
