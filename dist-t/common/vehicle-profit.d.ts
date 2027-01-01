import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
export declare const FREIGHT_TX_TYPE = "\u0646\u0627\u0648\u0644\u0648\u0646";
export declare const DEAL_FREIGHT_TX_TYPE = "\u0646\u0627\u0648\u0644\u0648\u0646 \u062E\u0627\u0631\u062C\u064A";
export declare const SHIPPING_EXPENSE_TX_TYPE = "\u0645\u0635\u0631\u0648\u0641 \u0634\u062D\u0646";
export declare const SHIP_KINDS: readonly ["LOADING", "SHIFTING", "EVICTION", "OTHER"];
export type ShipKind = (typeof SHIP_KINDS)[number];
export declare const SHIP_KIND_LABEL: Record<ShipKind, string>;
export declare const isCartonRecovery: (name: string | null | undefined, kind?: string | null) => boolean;
export declare function shipKindOf(t: {
    shipKind?: string | null;
    category?: {
        name: string;
    } | null;
}): ShipKind;
export declare function computeVehicleProfits(prisma: PrismaService, where: Prisma.ManifestWhereInput): Promise<{
    id: string;
    no: string;
    date: Date;
    clientName: string;
    vehicleNo: string | null;
    trailerNo: string | null;
    vehicleLabel: string | null;
    driverName: string | null;
    vehicleSource: import(".prisma/client").$Enums.VehicleSource;
    invoice: {
        id: string;
        no: string;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        currency: import(".prisma/client").$Enums.Currency;
    } | null;
    deal: {
        id: string;
        no: string;
    } | null;
    revenue: {
        id: string;
        name: string;
        qty: number;
        price: number;
        total: number;
        note: string | null;
        invoiceNo: string | null;
    }[];
    revenueTotal: number;
    unassignedCharges: {
        id: string;
        name: string;
        qty: number;
        price: number;
        total: number;
        note: string | null;
        invoiceNo: string | null;
    }[];
    rent: {
        total: number;
        lines: {
            id: string;
            driverName: string;
            amount: number;
            departureDate: Date;
            arrivalDate: Date | null;
        }[];
    };
    customs: {
        total: number;
        lines: {
            id: string;
            date: Date;
            amount: number;
            office: {
                uid: string;
                name: string;
            } | null;
            note: string | null;
        }[];
    };
    freight: {
        total: number;
        lines: {
            id: string;
            date: Date;
            amount: number;
            note: string | null;
            treasury: string | null;
            invoiceNo: string;
        }[];
        shared: boolean;
    };
    vehicleExpenses: {
        total: number;
        lines: {
            id: string;
            date: Date;
            category: string | null;
            kind: "LOADING" | "SHIFTING" | "EVICTION" | "OTHER";
            amount: number;
            auto: boolean;
            note: string | null;
            treasury: string | null;
        }[];
        byCategory: {
            name: string;
            total: number;
        }[];
    };
    otherExpenses: {
        total: number;
        lines: {
            id: string;
            date: Date;
            category: string | null;
            kind: "LOADING" | "SHIFTING" | "EVICTION" | "OTHER";
            amount: number;
            auto: boolean;
            note: string | null;
            treasury: string | null;
        }[];
    };
    costs: number;
    profit: number;
}[]>;
