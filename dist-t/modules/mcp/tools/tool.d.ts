import { z } from 'zod';
import type { SessionUser } from '../../../auth/auth-user';
export declare const MAX_ROWS = 50;
export interface McpTool<S extends z.ZodRawShape = any> {
    name: string;
    title: string;
    description: string;
    input: S;
    views?: string[];
    also?: string;
    primary?: boolean;
    granted?: string;
    prepares?: boolean;
    run(args: z.objectOutputType<S, z.ZodTypeAny>, user: SessionUser): Promise<unknown>;
}
export declare class Parts {
    readonly list: ({
        type: 'text';
        text: string;
    } | {
        type: 'image';
        data: string;
        mimeType: string;
    })[];
    constructor(list: ({
        type: 'text';
        text: string;
    } | {
        type: 'image';
        data: string;
        mimeType: string;
    })[]);
}
export declare const tool: <S extends z.ZodRawShape>(t: McpTool<S>) => McpTool;
export declare function canUse(t: Pick<McpTool, 'views' | 'also' | 'primary' | 'granted'>, user: SessionUser): boolean;
export declare const id: (what: string) => z.ZodString;
export declare const day: z.ZodEffects<z.ZodString, string, string>;
export declare const period: {
    from: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
    to: z.ZodOptional<z.ZodEffects<z.ZodString, string, string>>;
};
export declare const paging: {
    page: z.ZodDefault<z.ZodNumber>;
};
export declare const search: z.ZodOptional<z.ZodString>;
export declare const ymd: (d: Date | string | null | undefined) => string | null;
export declare const round: (n: unknown) => number;
export declare const balance: (n: unknown, currency?: string) => {
    amount: number;
    currency: string;
    side: string;
};
export declare function pageOf<T, R>(rows: T[], page: number, map: (r: T) => R): {
    note?: string | undefined;
    rows: R[];
    total: number;
    page: number;
    pages: number;
};
export declare const listed: <R>(rows: R[], total: number, page: number) => {
    note?: string | undefined;
    rows: R[];
    total: number;
    page: number;
    pages: number;
};
export declare function capLists(v: unknown): unknown;
