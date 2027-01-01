import { PrismaService } from '../../prisma/prisma.service';
import { CreateOwnerEntryDto, UpdateOwnerEntryDto } from './dto/finance.dto';
export declare class FinanceService {
    private prisma;
    constructor(prisma: PrismaService);
    private range;
    findAll(ownerId: number, from?: string, to?: string): Promise<{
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
    create(ownerId: number, dto: CreateOwnerEntryDto): import(".prisma/client").Prisma.Prisma__OwnerEntryClient<{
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
    private own;
    update(uid: string, ownerId: number, dto: UpdateOwnerEntryDto): Promise<{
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
    remove(uid: string, ownerId: number): Promise<{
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
