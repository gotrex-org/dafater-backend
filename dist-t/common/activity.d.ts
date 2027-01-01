import { Activity, PrismaClient } from '@prisma/client';
export declare const SHIPPING_TX_TYPES: string[];
export declare const INVOICE_CHARGES_TX_TYPE = "\u0628\u0646\u0648\u062F \u0634\u062D\u0646";
export declare const INVOICE_CONTRACTOR_FREIGHT_TYPE = "\u0646\u0627\u0648\u0644\u0648\u0646 \u0641\u0627\u062A\u0648\u0631\u0629 \u0639\u0644\u0649 \u0645\u0642\u0627\u0648\u0644";
export declare function registerActivityMiddleware(prisma: PrismaClient): void;
export declare function shippingPortion(amount: number, activity: Activity, shippingPct?: number | null): number;
