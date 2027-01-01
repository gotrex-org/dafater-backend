export declare const RECORD_TYPES: readonly ["MANIFEST", "PURCHASE", "ADJUSTMENT", "NONE"];
export type RecordType = (typeof RECORD_TYPES)[number];
export declare class LinkDto {
    phone?: string;
}
export declare class AddGroupDto {
    name: string;
}
export declare class UpdateGroupDto {
    name?: string;
    warehouseId?: string | null;
    instructions?: string;
    recordIn?: RecordType;
    recordOut?: RecordType;
}
export declare class PeriodDto {
    from: string;
    to: string;
}
export declare class GroupMessagesDto {
    show?: 'goods' | 'unclear' | 'open';
    before?: string;
}
export declare class MovementDto {
    was?: number;
    direction: 'IN' | 'OUT';
    productId?: string | null;
    item: string;
    qty: number;
    unit?: string | null;
    price?: number | null;
    vehicleNo?: string | null;
    partyName?: string | null;
}
export declare class ReadingDto {
    movements: MovementDto[];
    typed?: string;
    docNo?: string | null;
    docDate?: string | null;
    docTotal?: number | null;
}
export declare class SaveReadingDto extends ReadingDto {
    learn: string[];
}
export declare class RecordDto {
    direction: 'IN' | 'OUT';
    type: RecordType;
    uids?: string[];
    always?: boolean;
}
export declare class NoteDto {
    text: string;
}
