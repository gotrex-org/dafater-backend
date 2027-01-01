import { CreateOwnerEntryDto, UpdateOwnerEntryDto } from './dto/finance.dto';
import { FinanceService } from './finance.service';
export declare class FinanceController {
    private service;
    constructor(service: FinanceService);
    findAll(user: any, from?: string, to?: string): Promise<{
        entries: {
            id: number;
            uid: string;
            createdAt: Date;
            updatedAt: Date;
            discount: number;
            kind: import(".prisma/client").$Enums.OwnerEntryKind;
            date: Date;
            note: string | null;
            amount: number;
            title: string;
            ownerId: number;
        }[];
        totals: Record<string, {
            amount: number;
            discount: number;
            net: number;
            count: number;
        }>;
    }>;
    create(dto: CreateOwnerEntryDto, user: any): import(".prisma/client").Prisma.Prisma__OwnerEntryClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        discount: number;
        kind: import(".prisma/client").$Enums.OwnerEntryKind;
        date: Date;
        note: string | null;
        amount: number;
        title: string;
        ownerId: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(id: string, dto: UpdateOwnerEntryDto, user: any): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        discount: number;
        kind: import(".prisma/client").$Enums.OwnerEntryKind;
        date: Date;
        note: string | null;
        amount: number;
        title: string;
        ownerId: number;
    }>;
    remove(id: string, user: any): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        discount: number;
        kind: import(".prisma/client").$Enums.OwnerEntryKind;
        date: Date;
        note: string | null;
        amount: number;
        title: string;
        ownerId: number;
    }>;
}
