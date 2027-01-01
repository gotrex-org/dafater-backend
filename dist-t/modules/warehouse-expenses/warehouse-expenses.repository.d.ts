import { PrismaService } from '../../prisma/prisma.service';
import { CreateWarehouseScheduleDto } from './dto/warehouse-expenses.dto';
export declare class WarehouseExpensesRepository {
    private prisma;
    constructor(prisma: PrismaService);
    listSchedules(): import(".prisma/client").Prisma.PrismaPromise<({
        category: {
            uid: string;
            name: string;
        } | null;
        warehouse: {
            uid: string;
            name: string;
        } | null;
    } & {
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        warehouseId: number | null;
        treasuryId: number | null;
        active: boolean;
        amount: number;
        lastApplied: string | null;
        title: string;
        dayOfMonth: number;
    })[]>;
    createSchedule(dto: CreateWarehouseScheduleDto): Promise<{
        category: {
            uid: string;
            name: string;
        } | null;
        warehouse: {
            uid: string;
            name: string;
        } | null;
    } & {
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        warehouseId: number | null;
        treasuryId: number | null;
        active: boolean;
        amount: number;
        lastApplied: string | null;
        title: string;
        dayOfMonth: number;
    }>;
    removeSchedule(uid: string): import(".prisma/client").Prisma.Prisma__WarehouseExpenseScheduleClient<{
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        warehouseId: number | null;
        treasuryId: number | null;
        active: boolean;
        amount: number;
        lastApplied: string | null;
        title: string;
        dayOfMonth: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    processDue(now?: Date): Promise<void>;
    listOpenDues(): import(".prisma/client").Prisma.PrismaPromise<({
        schedule: {
            category: {
                name: string;
            } | null;
            warehouse: {
                name: string;
            } | null;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        paid: boolean;
        amount: number;
        scheduleId: number;
        title: string;
        period: string;
        paidAt: Date | null;
    })[]>;
    countOpenDues(): import(".prisma/client").Prisma.PrismaPromise<number>;
    payDue(uid: string, treasuryUid: string, createdById?: number): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        paid: boolean;
        amount: number;
        scheduleId: number;
        title: string;
        period: string;
        paidAt: Date | null;
    }>;
}
