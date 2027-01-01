export interface Paper {
    docNo: string | null;
    docDate: string | null;
    docTotal: number | null;
}
export declare const cleanNo: (s: string | null | undefined) => string | null;
export declare function paperDay(s: string | null | undefined, sentDay: string): string | null;
export declare function totalProblem(rows: {
    qty: number;
    price: number | null;
}[], total: number | null): string | null;
interface Seen extends Pick<Paper, 'docNo'> {
    id: number;
    sentAt: Date;
    movements: {
        partyName: string | null;
    }[];
}
export declare function sameDoc(m: Seen, recorded: Seen[]): Date | null;
export {};
