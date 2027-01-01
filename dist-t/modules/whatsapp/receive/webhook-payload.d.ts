export declare function safeEqual(a: string, b: string): boolean;
export declare function validSignature(raw: Buffer | undefined, header: unknown, secret: string): boolean;
export interface IncomingMessage {
    phoneNumberId: string | null;
    waMessageId: string;
    phone: string | null;
    waUserId: string | null;
    profileName: string | null;
    type: string;
    text: string | null;
    sentAt: Date;
    replyToWaId: string | null;
    mediaId: string | null;
    mediaMime: string | null;
    mediaName: string | null;
    payload: any;
}
export declare function parseWebhook(body: any): IncomingMessage[];
