import { OwnerEntryKind } from '@prisma/client';
export declare class CreateOwnerEntryDto {
    kind: OwnerEntryKind;
    title: string;
    amount: number;
    discount?: number;
    date: string;
    note?: string;
}
export declare class UpdateOwnerEntryDto {
    kind?: OwnerEntryKind;
    title?: string;
    amount?: number;
    discount?: number;
    date?: string;
    note?: string;
}
