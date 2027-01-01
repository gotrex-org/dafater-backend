export declare class CreateAdjustmentDto {
    date: string;
    warehouseId: string;
    productId: string;
    qty: number;
    note?: string;
}
export declare class TransferItemDto {
    productId: string;
    qty: number;
}
export declare class TransferStockDto {
    date: string;
    fromWarehouseId: string;
    toWarehouseId: string;
    items: TransferItemDto[];
    note?: string;
}
