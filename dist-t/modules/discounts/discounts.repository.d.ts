import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateDiscountDto, CreateDiscountScheduleDto } from './dto/discounts.dto';
export declare class DiscountsRepository {
    private prisma;
    constructor(prisma: PrismaService);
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
    createSchedule(dto: CreateDiscountScheduleDto): import(".prisma/client").Prisma.Prisma__DiscountScheduleClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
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
    private goodsVolume;
    processDue(now?: Date): Promise<void>;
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
    findByUid(id: string): import(".prisma/client").Prisma.Prisma__DiscountClient<{
        id: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string): import(".prisma/client").Prisma.Prisma__DiscountClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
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
}
