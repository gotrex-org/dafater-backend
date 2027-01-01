export declare function localDayStart(day: string, tz?: string): Date;
export declare function localDayEnd(day: string, tz?: string): Date;
export declare function localDayRange(from?: string, to?: string, tz?: string): {
    gte: Date | undefined;
    lt: Date | undefined;
} | undefined;
export declare function localDayOf(at: Date, tz?: string): string;
export declare function backdateNote(date: Date | string | null | undefined, now?: Date): string;
