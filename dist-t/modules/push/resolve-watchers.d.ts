import type { Watcher } from './watchers.config';
export declare const normName: (s: string) => string;
export interface Resolved {
    watch: Map<number, string[]>;
    closers: Map<number, string[]>;
    problems: string[];
}
export declare function resolveWatchers(watchers: Watcher[], users: {
    id: number;
    name: string;
}[], treasuries: {
    uid: string;
    name: string;
}[]): Resolved;
