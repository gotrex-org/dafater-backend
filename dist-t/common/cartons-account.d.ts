import { Prisma, PrismaClient } from '@prisma/client';
export declare const CARTONS_ACCOUNT_NAME = "\u0631\u0635\u064A\u062F \u0627\u0644\u0643\u0631\u0627\u062A\u064A\u0646";
export declare const CARTONS_TOPUP_TYPE = "\u0631\u0635\u064A\u062F \u0643\u0631\u0627\u062A\u064A\u0646";
export declare const DEFAULT_CARTON_PRICE = 15;
export declare const DEFAULT_SHIFT_LABOR = 5;
type Db = PrismaClient | Prisma.TransactionClient;
export declare const isCartonName: (name: string | null | undefined) => boolean;
export declare function cartonsAccount(db: Db): Promise<{
    id: number;
    uid: string;
    name: string;
    opening: number;
}>;
export {};
