import { ReminderKind, ReminderRecurrence } from '@prisma/client';
export declare class CreateReminderDto {
    title: string;
    kind: ReminderKind;
    amount?: number;
    recurrence: ReminderRecurrence;
    dayOfMonth?: number;
    date?: string;
    note?: string;
}
export declare class UpdateReminderDto {
    title?: string;
    kind?: ReminderKind;
    amount?: number;
    recurrence?: ReminderRecurrence;
    dayOfMonth?: number;
    date?: string;
    note?: string;
}
