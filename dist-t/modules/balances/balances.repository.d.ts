import { PrismaService } from '../../prisma/prisma.service';
import { type FifoResult } from '../../common/usd-fifo';
export declare class BalancesRepository {
    private prisma;
    constructor(prisma: PrismaService);
    partyBalance(partyId: number): Promise<number>;
    partyBalanceMulti(partyIds: number[]): Promise<number>;
    usdFifo(before?: Date): Promise<FifoResult>;
    avgExchangeRateByParty(): Promise<Record<number, number>>;
    allPartyBalances(): Promise<Record<number, number>>;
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
    private purchaseCosts;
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
    stockMap(): Promise<Map<string, number>>;
    unitCosts(productIds: number[], fifo?: FifoResult): Promise<Map<number, number>>;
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
    warehouseValues(): Promise<Map<number, number>>;
    warehouseValue(warehouseId: number): Promise<number>;
    totalInventoryValue(): Promise<number>;
}
