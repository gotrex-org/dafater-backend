import type { Prisma } from '@prisma/client';
import type { CashRow, Names, RawEvent } from './treasury-changes';
export type EventNames = Names & {
    user: (id: number) => string | undefined;
};
export declare function lookupNames(db: Prisma.TransactionClient, events: RawEvent[]): Promise<EventNames>;
export declare function creatorOf(changes: {
    before?: CashRow;
    after?: CashRow;
}[], names: EventNames): string | undefined;
