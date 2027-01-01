export type FifoTx = {
    id: number;
    partyId: number;
    date: Date;
    createdAt: Date;
    debit: number;
    credit: number;
    cashIn: number;
    cashOut: number;
    exchangeRate: number;
    invoiceId: number | null;
    agentRate?: number;
};
export type AgentRate = {
    date: Date;
    rate: number;
};
export declare function rateAtDate(rates: AgentRate[], date: Date): number | null;
export type FifoTxResult = {
    usd: number;
    egp: number;
    pricedUsd: number;
    unpricedUsd: number;
    rate: number;
    side: 'debit' | 'credit';
};
export type FifoInvoiceResult = {
    usd: number;
    egp: number;
    pricedUsd: number;
    unpricedUsd: number;
    rate: number;
};
export type FifoPartyResult = {
    usdBalance: number;
    egpBalance: number;
    unpricedUsd: number;
    lastRate: number;
    openingRate: number;
};
export type FifoResult = {
    byTx: Map<number, FifoTxResult>;
    byInvoice: Map<number, FifoInvoiceResult>;
    byParty: Map<number, FifoPartyResult>;
};
export declare function computeUsdFifo(parties: {
    id: number;
    opening: number;
}[], txs: FifoTx[], agentRates?: AgentRate[]): FifoResult;
