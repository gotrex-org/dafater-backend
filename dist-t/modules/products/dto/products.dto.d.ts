export declare class CreateProductDto {
    name: string;
    unit?: string;
    service?: boolean;
    pinSale?: boolean;
    pinPurchase?: boolean;
    price?: number;
    purchasePrice?: number;
    salePrice?: number;
}
export declare class UpdateProductDto {
    name?: string;
    unit?: string;
    service?: boolean;
    pinSale?: boolean;
    pinPurchase?: boolean;
    price?: number;
    purchasePrice?: number;
    salePrice?: number;
}
export declare class MergeProductsDto {
    targetId: string;
    sourceIds: string[];
}
