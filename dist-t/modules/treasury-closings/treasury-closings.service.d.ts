import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateClosingDto } from './dto/treasury-closings.dto';
interface Closer {
    intId: number;
    closeTreasuryIds?: string[];
}
export declare class TreasuryClosingsService {
    private prisma;
    constructor(prisma: PrismaService);
    status(user: Closer): Promise<{
        otherEffect: number;
        changes: {
            kind: import("./closing-changes").ChangeKind;
            at: Date;
            delta: number;
            date: string;
            text: string;
            actor: string | null;
        }[];
        cashIn: number;
        cashOut: number;
        oldEffect: number;
        treasuryId: string;
        name: string;
        currency: string;
        balance: number;
        seen: string;
        last: {
            system: number;
            actual: number;
            note: string | null;
            createdAt: Date;
        } | null;
    }[]>;
    history(user: Closer, q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<unknown>>;
    close(user: Closer, dto: CreateClosingDto): Promise<{
        uid: string;
        createdAt: Date;
        actual: number;
        system: number;
    }>;
    private read;
    private describe;
}
export {};
