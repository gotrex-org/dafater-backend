import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateDiscountDto, CreateDiscountScheduleDto } from './dto/discounts.dto';
import { DiscountsRepository } from './discounts.repository';
export declare class DiscountsService {
    private repo;
    private prisma;
    constructor(repo: DiscountsRepository, prisma: PrismaService);
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        partyId: number;
        note: string | null;
        percent: number | null;
        amount: number;
        periodFrom: Date | null;
        periodTo: Date | null;
        scheduleId: number | null;
    }>>;
    create(dto: CreateDiscountDto, createdById?: number): Promise<({
        party: {
            id: number;
            uid: string;
            name: string;
            hidden: boolean;
            createdAt: Date;
            updatedAt: Date;
            type: import(".prisma/client").$Enums.PartyType | null;
            currency: import(".prisma/client").$Enums.Currency;
            note: string | null;
            linkedPartyId: number | null;
            role: import(".prisma/client").$Enums.PartyRole;
            phone: string | null;
            opening: number;
            isDirectSale: boolean;
            clearanceSupplierId: number | null;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        partyId: number;
        note: string | null;
        percent: number | null;
        amount: number;
        periodFrom: Date | null;
        periodTo: Date | null;
        scheduleId: number | null;
    }) | null>;
    listSchedules(): import(".prisma/client").Prisma.PrismaPromise<({
        party: {
            id: number;
            uid: string;
            name: string;
            hidden: boolean;
            createdAt: Date;
            updatedAt: Date;
            type: import(".prisma/client").$Enums.PartyType | null;
            currency: import(".prisma/client").$Enums.Currency;
            note: string | null;
            linkedPartyId: number | null;
            role: import(".prisma/client").$Enums.PartyRole;
            phone: string | null;
            opening: number;
            isDirectSale: boolean;
            clearanceSupplierId: number | null;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        partyId: number;
        note: string | null;
        percent: number;
        active: boolean;
        amount: number;
        cartons: number;
        cartonPrice: number;
        recurrence: import(".prisma/client").$Enums.DiscountRecurrence;
        startDate: Date;
        lastApplied: string | null;
    })[]>;
    createSchedule(dto: CreateDiscountScheduleDto): Promise<{
        party: {
            id: number;
            uid: string;
            name: string;
            hidden: boolean;
            createdAt: Date;
            updatedAt: Date;
            type: import(".prisma/client").$Enums.PartyType | null;
            currency: import(".prisma/client").$Enums.Currency;
            note: string | null;
            linkedPartyId: number | null;
            role: import(".prisma/client").$Enums.PartyRole;
            phone: string | null;
            opening: number;
            isDirectSale: boolean;
            clearanceSupplierId: number | null;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        partyId: number;
        note: string | null;
        percent: number;
        active: boolean;
        amount: number;
        cartons: number;
        cartonPrice: number;
        recurrence: import(".prisma/client").$Enums.DiscountRecurrence;
        startDate: Date;
        lastApplied: string | null;
    }>;
    removeSchedule(uid: string): import(".prisma/client").Prisma.Prisma__DiscountScheduleClient<{
        id: number;
        uid: string;
        createdAt: Date;
        partyId: number;
        note: string | null;
        percent: number;
        active: boolean;
        amount: number;
        cartons: number;
        cartonPrice: number;
        recurrence: import(".prisma/client").$Enums.DiscountRecurrence;
        startDate: Date;
        lastApplied: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string, cascade: boolean): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        partyId: number;
        note: string | null;
        percent: number | null;
        amount: number;
        periodFrom: Date | null;
        periodTo: Date | null;
        scheduleId: number | null;
    }>;
}
