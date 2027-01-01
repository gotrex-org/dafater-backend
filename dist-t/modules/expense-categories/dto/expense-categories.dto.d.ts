export declare class CategoryDto {
    name: string;
    group?: 'WAREHOUSE' | 'EXTERNAL';
    addsToGoods?: boolean;
    activity?: 'TRADE' | 'SHIPPING' | 'SHARED';
    vehicleLink?: boolean;
}
