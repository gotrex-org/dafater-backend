import { PrismaService } from '../../prisma/prisma.service';
export declare class SettlementShipping {
    private prisma;
    constructor(prisma: PrismaService);
    private profits;
    private base;
    list(partnerId: number, withProfit: boolean): Promise<{
        rowId: number;
        approved: boolean;
        priced: boolean;
        posted: boolean;
        posting: {
            id: string;
            no: number;
            date: Date;
        } | null;
        postingRowId: number | null;
        amount: number | null;
        rawAmount: number;
        profit: number | null;
        id: string;
        no: string;
        date: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string | null;
        clientName: string | null;
        invoiceNo: string | null;
    }[]>;
    candidates(partnerId: number, withProfit: boolean): Promise<{
        selected: boolean;
        approved: boolean;
        profit: number | null;
        id: string;
        no: string;
        date: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string | null;
        clientName: string | null;
        invoiceNo: string | null;
    }[]>;
    add(partnerId: number, manifestUids: string[], approved: boolean): Promise<{
        added: number;
        skipped: number;
    }>;
    private row;
    remove(partnerId: number, manifestUid: string): Promise<{
        ok: boolean;
    }>;
    setAmount(partnerId: number, manifestUid: string, amount: number): Promise<{
        posted: boolean;
    }>;
}
