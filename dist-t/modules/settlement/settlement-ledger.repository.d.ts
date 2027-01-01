import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
export declare const LEDGER_TYPES: {
    readonly capital: "رأس مال تصفية";
    readonly payment: "سحب تصفية";
    readonly due: "مستحق تصفية";
    readonly share: "نصيب تصفية";
};
export interface LedgerRow {
    partnerItemId?: number;
    partnerCapitalId?: number;
    partnerPaymentId?: number;
    partnerVehicleId?: number;
    partnerTruckId?: number;
    partnerTruckSaleId?: number;
    partnerManifestId?: number;
    type: string;
    date: Date;
    treasuryId: number | null;
    debit: number;
    credit: number;
    cashIn: number;
    cashOut: number;
    expAmt: number;
    note: string;
    createdById: number | null;
}
export declare class SettlementLedgerRepository {
    private prisma;
    constructor(prisma: PrismaService);
    egpTreasuryId(uid: string): Promise<number>;
    createCapitalMovement(data: {
        partnerId: number;
        date: Date;
        amount: number;
        note: string | null;
        createdById: number | null;
        treasuryId: number | null;
    }): Prisma.Prisma__PartnerCapitalMovementClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    createPayment(data: {
        partnerId: number;
        date: Date;
        amount: number;
        note: string | null;
        createdById: number | null;
        treasuryId: number | null;
    }): Prisma.Prisma__PartnerPaymentClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    capitalRows(partnerId: number): Prisma.PrismaPromise<{
        id: number;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        amount: number;
    }[]>;
    paymentRows(partnerId: number): Prisma.PrismaPromise<{
        id: number;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        amount: number;
    }[]>;
    ensureParty(partner: {
        id: number;
        name: string;
        partyId: number | null;
        capital: number;
    }): Promise<number>;
    clear(partyId: number): Promise<void>;
    apply(partyId: number, rows: LedgerRow[]): Promise<void>;
    allPartners(): Prisma.PrismaPromise<{
        uid: string;
    }[]>;
    deleteParty(partyId: number): Promise<void>;
}
