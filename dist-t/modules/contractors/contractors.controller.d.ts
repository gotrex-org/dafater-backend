import { ContractorDto, ContractorStatementQueryDto, ContractorTripDto, LoadableQueryDto, PayContractorDto, UpdateContractorDto, UpdateContractorTripDto } from './dto/contractors.dto';
import { ContractorsService } from './contractors.service';
export declare class ContractorsController {
    private service;
    constructor(service: ContractorsService);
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
    loadable(q: LoadableQueryDto): Promise<{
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
    updateTrip(tripId: string, dto: UpdateContractorTripDto): Promise<{
        uid: string;
    }>;
    removeTrip(tripId: string): Promise<{
        ok: boolean;
    }>;
    removePayment(txId: string): Promise<{
        ok: boolean;
    }>;
    statement(id: string, q: ContractorStatementQueryDto): Promise<{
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
    update(id: string, dto: UpdateContractorDto): Promise<{
        uid: string;
        name: string;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
    }>;
    addTrip(id: string, dto: ContractorTripDto, user: any): Promise<{
        uid: string;
    }>;
    pay(id: string, dto: PayContractorDto, user: any): Promise<{
        uid: string;
    }>;
}
