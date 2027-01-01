export declare const PUSH_HOSTS: RegExp;
declare class PushKeysDto {
    p256dh: string;
    auth: string;
}
export declare class SubscribeDto {
    endpoint: string;
    keys: PushKeysDto;
    confirm?: boolean;
}
export declare class UnsubscribeDto {
    endpoint: string;
}
export {};
