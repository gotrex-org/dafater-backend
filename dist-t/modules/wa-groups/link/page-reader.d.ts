import type { Row } from '../receive/chat-message';
export declare const PAGE: {
    chats: string;
    qr: string;
    byPhone: string;
    phoneScreen: string;
    phone: string;
    search: string;
    title: string;
    main: string;
    header: string;
    message: string;
};
export declare function linkCode(): string | null;
export declare function readRows(): Row[];
export declare function chatKind(): 'group' | 'person' | 'unknown';
