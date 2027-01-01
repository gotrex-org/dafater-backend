import type { TrackedRequest } from './request-tracker';
export interface GroupableEvent {
    txid: string;
    at: Date;
}
export interface EventGroup<T> {
    events: T[];
    actor?: string;
    actorId?: number;
}
export declare function readyGroups<T extends GroupableEvent>(events: T[], during: (at: number) => TrackedRequest[], now: number): EventGroup<T>[];
