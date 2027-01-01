import { PrismaService } from '../../prisma/prisma.service';
import { ContractorDto, ContractorStatementQueryDto, ContractorTripDto, PayContractorDto, UpdateContractorDto, UpdateContractorTripDto } from './dto/contractors.dto';
export declare const CONTRACTOR_TRIP_TYPE = "\u0646\u0627\u0648\u0644\u0648\u0646 \u0645\u0642\u0627\u0648\u0644";
export declare const CONTRACTOR_PAY_TYPE = "\u0633\u062F\u0627\u062F \u0645\u0642\u0627\u0648\u0644";
export declare class ContractorsService {
    private prisma;
    constructor(prisma: PrismaService);
    private requireContractor;
    private dueOf;
    list(): Promise<{
        trips: number;
        due: number;
        uid: string;
        name: string;
        note: string | null;
        phone: string | null;
    }[]>;
    create(dto: ContractorDto): Promise<{
        uid: string;
        name: string;
    }>;
    update(uid: string, dto: UpdateContractorDto): Promise<{
        uid: string;
        name: string;
    }>;
    remove(uid: string): Promise<{
        ok: boolean;
    }>;
    statement(uid: string, q: ContractorStatementQueryDto): Promise<{
        contractor: {
            uid: string;
            name: string;
            phone: string | null;
            note: string | null;
        };
        due: number;
        opening: number;
        closing: number;
        totals: {
            freight: number;
            paid: number;
            trips: number;
        };
        rows: (Omit<{
            uid: string;
            type: string;
            debit: number;
            credit: number;
            date: Date;
            note: string | null;
            treasury: {
                uid: string;
                name: string;
            } | null;
            contractorTripId: number | null;
        }, "contractorTripId"> & {
            contractorTrip: unknown;
            balance: number;
        })[];
    }>;
    private loadedQty;
    loadable(search?: string, from?: string, to?: string, excludeTripUid?: string): Promise<{
        loaded: number;
        remaining: number;
        invoiceId: string;
        invoiceNo: string;
        date: Date;
        supplierName: string;
        buyer: string | null;
        productId: string;
        productName: string;
        unit: string | null;
        qty: number;
    }[]>;
    private resolveLoads;
    private split;
    private writeLoads;
    addTrip(uid: string, dto: ContractorTripDto, userIntId?: number): Promise<{
        uid: string;
    }>;
    updateTrip(tripUid: string, dto: UpdateContractorTripDto): Promise<{
        uid: string;
    }>;
    removeTrip(tripUid: string): Promise<{
        ok: boolean;
    }>;
    pay(uid: string, dto: PayContractorDto, userIntId?: number): Promise<{
        uid: string;
    }>;
    removePayment(txUid: string): Promise<{
        ok: boolean;
    }>;
}
