export declare class OrderItemDto {
    name: string;
    qty: number;
}
export declare class CreateOrderDto {
    name: string;
    phone?: string;
    note?: string;
    items: OrderItemDto[];
}
export declare class UpdateOrderDto {
    name?: string;
    phone?: string;
    note?: string;
    items?: OrderItemDto[];
}
export declare class ReceiveItemDto {
    id: string;
    received: number;
}
export declare class ReceiveOrderDto {
    items: ReceiveItemDto[];
}
