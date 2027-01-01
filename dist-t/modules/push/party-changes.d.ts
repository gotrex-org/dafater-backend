export interface PartyRow {
    type: string;
    date: string;
    partyId: number;
    createdById: number | null;
    debit: number;
    credit: number;
}
export interface PartyRawEvent {
    before: PartyRow | null;
    after: PartyRow | null;
}
export interface PartyChange {
    before?: PartyRow;
    after?: PartyRow;
}
export interface PartyInfo {
    uid: string;
    name: string;
    currency: string;
}
export interface PartyMessage {
    title: string;
    body: string;
    url: string;
}
export declare function netPartyChanges(events: PartyRawEvent[], partyId: number): PartyChange[];
export declare function composePartyMessages(events: PartyRawEvent[], party: (id: number) => PartyInfo | undefined, actor?: string): PartyMessage[];
