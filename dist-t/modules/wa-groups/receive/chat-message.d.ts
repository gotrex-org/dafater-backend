export interface Row {
    id: string;
    pre: string | null;
    time: string | null;
    sender: string | null;
    fromMe: boolean;
    type: string;
    text: string | null;
    revoked: boolean;
    edited: boolean;
    fileName: string | null;
}
export interface ChatMessage {
    waId: string;
    sender: string | null;
    fromMe: boolean;
    type: string;
    text: string | null;
    sentAt: Date;
    revoked: boolean;
    fileName: string | null;
    file?: {
        data: Buffer;
        mime: string;
    };
    fileError?: string;
}
export declare function cairoToUtc(y: number, mo: number, d: number, h: number, mi: number): Date;
export declare function parseStamp(pre: string, now?: Date): {
    at: Date;
    sender: string;
} | null;
export declare function toMessages(rows: Row[], now?: Date): (Omit<ChatMessage, 'file' | 'fileError'>)[];
