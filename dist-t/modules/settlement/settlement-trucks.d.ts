import { BalancesService } from '../balances/balances.service';
import { SettlementRepository } from './settlement.repository';
type PartnerRow = Awaited<ReturnType<SettlementRepository['partnerByUid']>>;
type CapitalMovementRow = Awaited<ReturnType<SettlementRepository['capitalMovements']>>[number];
export interface TruckProduct {
    productId: string;
    productName: string;
    unit: string | null;
    qty: number;
    unitPrice: number | null;
    capital: number | null;
    sold: number;
    left: number;
    prevPrice: number | null;
    prevInvoiceNo: string | null;
    fixedPerUnit: number;
}
export interface TruckSale {
    invoiceId: string;
    invoiceNo: string;
    date: string;
    clientName: string;
    productName: string;
    qty: number;
    salePrice: number | null;
    unitPrice: number | null;
    revenue: number | null;
    cost: number | null;
    fixedDue: number;
    opExpense: number;
    profit: number | null;
    splitNote: string | null;
    countedElsewhere: boolean;
}
export declare class SettlementTrucks {
    private repo;
    private balances;
    constructor(repo: SettlementRepository, balances: BalancesService);
    compute(partner: PartnerRow, moves: CapitalMovementRow[]): Promise<{
        rowId: number;
        id: string;
        invoiceNo: string;
        date: string;
        supplierName: string;
        currency: import(".prisma/client").$Enums.Currency;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        manifestNo: string;
        note: string | null;
        capital: number;
        ownCapital: number;
        percent: number;
        qty: number;
        soldQty: number;
        leftQty: number;
        profit: number | null;
        share: number | null;
        computable: boolean;
        priceDiffs: {
            productName: string;
            prevPrice: number;
            unitPrice: number;
            prevInvoiceNo: string | null;
        }[];
        warnings: string[];
        products: TruckProduct[];
        sales: TruckSale[];
        saleShares: {
            share: number;
            saleId: number;
            uid: string;
            no: string;
            date: Date;
            profit: number;
        }[];
        rawProfit: number;
        rawShare: number;
    }[]>;
    private fx;
    private walk;
    private capitalAt;
    private build;
}
export {};
