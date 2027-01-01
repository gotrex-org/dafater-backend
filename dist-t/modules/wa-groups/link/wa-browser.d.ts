import { type ChatMessage } from '../receive/chat-message';
export type Entered = 'in' | 'qr' | 'code' | 'waiting';
export type Found = {
    status: 'FOUND' | 'NOT_GROUP';
} | {
    status: 'NOT_FOUND';
    similar: string[];
};
export interface Session {
    state(): Promise<{
        at: Entered;
        qr?: string;
        code?: string;
    }>;
    usePhone(phone: string): Promise<void>;
    phone(): Promise<string | null>;
    find(name: string): Promise<Found>;
    read(from: Date, known: Set<string>): Promise<ChatMessage[]>;
    close(): Promise<void>;
}
export interface WaBrowser {
    readonly configured: boolean;
    open(): Promise<Session>;
    forget(): Promise<void>;
}
export declare class RealBrowser implements WaBrowser {
    private get dir();
    get configured(): boolean;
    open(): Promise<Session>;
    forget(): Promise<void>;
}
