import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateDiscountDto, CreateDiscountScheduleDto } from './dto/discounts.dto';
import { DiscountsService } from './discounts.service';
export declare class DiscountsController {
    private service;
    constructor(service: DiscountsService);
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
    removeSchedule(id: string): import(".prisma/client").Prisma.Prisma__DiscountScheduleClient<{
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
    create(dto: CreateDiscountDto, user: any): Promise<({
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
    remove(id: string, cascade?: string): Promise<{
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
