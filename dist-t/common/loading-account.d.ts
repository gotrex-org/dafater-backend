import { Prisma, PrismaClient } from '@prisma/client';
export declare const LOADING_ACCOUNT_NAME = "\u0627\u0644\u0639\u0645\u0627\u0644\u0629";
export declare const LOADING_PAY_TYPE = "\u0633\u062F\u0627\u062F \u0639\u0645\u0627\u0644\u0629";
type Db = PrismaClient | Prisma.TransactionClient;
export declare function loadingAccount(db: Db): Promise<{
    id: number;
    uid: string;
    name: string;
    opening: number;
}>;
export {};
