import type { Direction } from '../read/rules';
export interface Told {
    id: number;
    day: string;
    direction: Direction;
    productId: number | null;
    item: string;
    qty: number;
    vehicleNo: string | null;
    recordUid: string | null;
}
export interface Recorded {
    uid: string;
    type: 'MANIFEST' | 'PURCHASE' | 'ADJUSTMENT';
    no: string | null;
    day: string;
    direction: Direction;
    item: string;
    productId: number | null;
    qty: number;
    vehicleNo: string | null;
}
export type State = 'MATCH' | 'DIFF' | 'MISSING';
export interface Compared {
    state: State;
    record: Pick<Recorded, 'uid' | 'type' | 'no' | 'day' | 'qty'> | null;
}
export declare function compare(told: Told[], recorded: Recorded[]): Map<number, Compared>;
