export declare const STATUSES: readonly ["NEW", "REVIEWED", "IGNORED"];
export type Status = (typeof STATUSES)[number];
export declare class MessagesQueryDto {
    status?: Status;
    senderId?: string;
    sectionId?: string;
    from?: string;
    to?: string;
    before?: string;
    limit?: number;
    blocked?: string;
}
export declare class SetStatusDto {
    status: Status;
}
export declare class SetSectionDto {
    sectionId: string;
}
export declare class CreateSectionDto {
    name: string;
    instructions?: string;
    partyId?: string | null;
    warehouseId?: string | null;
}
export declare class UpdateSectionDto {
    name?: string;
    instructions?: string;
    partyId?: string | null;
    warehouseId?: string | null;
    active?: boolean;
}
export declare class CreateSenderDto {
    name: string;
    warehouseId: string;
    sectionIds: string[];
    phone?: string;
    messageId?: string;
}
export declare class UpdateSenderDto {
    name?: string;
    warehouseId?: string;
    sectionIds?: string[];
    phone?: string;
    active?: boolean;
}
