export interface Watcher {
    user: string;
    treasuries: string[];
    closing?: boolean;
}
export declare const ACCOUNT_WATCHERS: {
    isPrimary: boolean;
};
export declare const WATCHERS: Watcher[];
