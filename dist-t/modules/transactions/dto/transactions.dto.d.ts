export declare enum EntryType {
    COLLECT = "collect",
    PAY_SUPPLIER = "paySupplier",
    EXPENSE = "expense",
    CASH = "cash",
    TRANSFER = "transfer",
    ADJUST = "adjust",
    UNKNOWN_COLLECT = "unknownCollect",
    DEPOSIT = "deposit",
    WITHDRAW = "withdraw",
    PARTY_TRANSFER = "partyTransfer"
}
export type CashDir = 'out' | 'in';
export type CashTarget = 'client' | 'supplier' | 'warehouse' | 'external' | 'goods' | 'settlement' | 'account' | 'custody' | 'shipping' | 'loading' | 'cartons';
export type GoodsMode = 'invoices' | 'products' | 'count';
export interface GoodsItem {
    productId: string;
    count?: number;
}
export declare class ResolveDto {
    partyId: string;
    transferFee?: number;
}
export declare class PostEntryDto {
    type: EntryType;
    date: string;
    amount: number;
    partyId?: string;
    partyId2?: string;
    treasuryId?: string;
    treasuryId2?: string;
    categoryId?: string;
    warehouseId?: string;
    cashDir?: CashDir;
    cashTarget?: CashTarget;
    holderName?: string;
    custodyDest?: 'treasury' | 'client' | 'category';
    goodsMode?: GoodsMode;
    invoiceIds?: string[];
    goodsItems?: GoodsItem[];
    rate?: number;
    amount2?: number;
    direction?: 'debit' | 'credit';
    transferFee?: number;
    note?: string;
    clientNote?: string;
    manifestId?: string;
    shipKind?: 'LOADING' | 'SHIFTING' | 'EVICTION' | 'OTHER';
    freightInvoiceId?: string;
    freightProductId?: string;
}
export declare class UpdateTransactionDto {
    date?: string;
    amount?: number;
    note?: string;
    clientNote?: string;
    partyId?: string;
    treasuryId?: string;
}
