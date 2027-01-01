import { CreateWarehouseScheduleDto } from './dto/warehouse-expenses.dto';
import { WarehouseExpensesRepository } from './warehouse-expenses.repository';
export declare class WarehouseExpensesService {
    private repo;
    constructor(repo: WarehouseExpensesRepository);
    listSchedules(): Promise<({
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
    listDues(): Promise<({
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
    dueCount(): Promise<{
        count: number;
    }>;
    payDue(uid: string, treasuryId: string, createdById?: number): Promise<{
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
