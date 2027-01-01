export declare class RequestItemDto {
    name: string;
    qty: number;
}
export declare class CreateRequestDto {
    date: string;
    clientId: string;
    note?: string;
    items: RequestItemDto[];
}
export declare class ReceiveItemDto {
    id: string;
    received: number;
}
export declare class ReceiveDto {
    items: ReceiveItemDto[];
}
