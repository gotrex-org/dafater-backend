export interface SplitRow {
    id: number;
    qty: number | null;
    posted: number | null;
}
export declare const QTY_EPS = 0.000001;
export declare function splitQty(docQty: number, rows: SplitRow[]): {
    qty: Map<number, number>;
    left: number;
};
