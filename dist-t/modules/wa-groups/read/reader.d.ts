import { z } from 'zod/v4';
import type { ProductRef, RuleData } from './rules';
export declare const MODEL = "claude-opus-5-6";
declare const Reading: z.ZodObject<{
    messages: z.ZodArray<z.ZodObject<{
        ref: z.ZodString;
        goods: z.ZodBoolean;
        unclear: z.ZodNullable<z.ZodString>;
        doc_no: z.ZodNullable<z.ZodString>;
        doc_date: z.ZodNullable<z.ZodString>;
        doc_total: z.ZodNullable<z.ZodNumber>;
        movements: z.ZodArray<z.ZodObject<{
            direction: z.ZodEnum<{
                IN: "IN";
                OUT: "OUT";
            }>;
            item: z.ZodString;
            qty: z.ZodNumber;
            unit: z.ZodNullable<z.ZodString>;
            price: z.ZodNullable<z.ZodNumber>;
            product: z.ZodNullable<z.ZodString>;
            vehicle: z.ZodNullable<z.ZodString>;
            party: z.ZodNullable<z.ZodString>;
        }, z.core.$strip>>;
    }, z.core.$strip>>;
}, z.core.$strip>;
export type ReadResult = z.infer<typeof Reading>['messages'][number];
export interface ReadMessage {
    ref: string;
    sender: string;
    at: string;
    text: string | null;
    file?: {
        mime: string;
        data: Uint8Array;
    };
}
export interface GroupContext {
    name: string;
    warehouse: string | null;
    instructions: string;
    rules: RuleData[];
    products: ProductRef[];
}
export declare const canSee: (mime: string | null) => boolean;
export declare function guideOf(g: GroupContext): string;
export declare class ClaudeReader {
    private client?;
    get configured(): boolean;
    private get api();
    read(g: GroupContext, before: ReadMessage[], list: ReadMessage[]): Promise<ReadResult[]>;
    digest(g: GroupContext, day: string, lines: string[]): Promise<string>;
}
export declare function readerProblem(e: unknown): string;
export {};
