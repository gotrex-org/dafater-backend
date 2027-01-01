import { DiscountRecurrence } from '@prisma/client';
export declare class CreateDiscountDto {
    date: string;
    partyId: string;
    amount?: number;
    percent?: number;
    cartons?: number;
    cartonPrice?: number;
    note?: string;
}
export declare class CreateDiscountScheduleDto {
    partyId: string;
    amount?: number;
    percent?: number;
    cartons?: number;
    cartonPrice?: number;
    recurrence: DiscountRecurrence;
    startDate: string;
    note?: string;
}
