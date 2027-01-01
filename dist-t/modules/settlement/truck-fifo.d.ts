export type FifoIn = {
    at: Date;
    seq: number;
    qty: number;
    lot: number | null;
};
export type FifoOut = {
    at: Date;
    seq: number;
    qty: number;
    saleItemId: number | null;
};
export type FifoTake = {
    saleItemId: number;
    lot: number | null;
    qty: number;
};
export declare function runFifo(ins: FifoIn[], outs: FifoOut[]): {
    takes: FifoTake[];
    remaining: Map<number, number>;
    pending: Map<number, number>;
};
