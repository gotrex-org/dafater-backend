export interface CashRow {
    type: string;
    date: string;
    createdAt?: string;
    partyId: number | null;
    categoryId: number | null;
    createdById: number | null;
    treasuryId: number | null;
    treasuryId2: number | null;
    cashIn: number;
    cashOut: number;
    cashIn2: number;
    cashOut2: number;
}
export interface RawEvent {
    before: CashRow | null;
    after: CashRow | null;
}
export interface Change {
    before?: CashRow;
    after?: CashRow;
}
export interface Names {
    party: (id: number) => string | undefined;
    category: (id: number) => string | undefined;
    treasury: (id: number) => string | undefined;
}
export declare function cashOn(r: CashRow, treasuryId: number): number;
export declare function pairChanges<R>(events: {
    before: R | null;
    after: R | null;
}[], on: (r: R) => boolean, same: (a: R, b: R) => boolean, rules: ((a: R, b: R) => boolean)[]): {
    before?: R;
    after?: R;
}[];
export declare function netChanges(events: RawEvent[], treasuryId: number): Change[];
export declare const TYPE_LABEL: Record<string, string>;
export declare function money(n: number, currency: string): string;
export declare function describeChange(c: Change, treasuryId: number, currency: string, names: Names): string;
export declare function composeMessage(changes: Change[], treasury: {
    id: number;
    name: string;
    currency: string;
}, names: Names, actor?: string): {
    title: string;
    body: string;
} | null;
