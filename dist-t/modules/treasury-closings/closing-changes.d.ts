import { Change, RawEvent } from '../push/treasury-changes';
export interface ClosingEvent extends RawEvent {
    id: number;
    txid: string;
    at: Date;
    groupId: number | null;
    actor: string | null;
}
export type ChangeKind = 'new' | 'old' | 'backdated';
export interface ClosingChange {
    change: Change;
    kind: ChangeKind;
    delta: number;
    at: Date;
    actor: string | null;
    group: Change[];
}
export declare const round2: (n: number) => number;
export declare function changesSince(events: ClosingEvent[], treasuryId: number, closedAt: Date): ClosingChange[];
export declare function totals(changes: ClosingChange[], treasuryId: number): {
    cashIn: number;
    cashOut: number;
    oldEffect: number;
};
