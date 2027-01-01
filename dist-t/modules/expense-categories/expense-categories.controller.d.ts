import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CategoryDto } from './dto/expense-categories.dto';
import { ExpenseCategoriesService } from './expense-categories.service';
export declare class ExpenseCategoriesController {
    private service;
    constructor(service: ExpenseCategoriesService);
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        activity: import(".prisma/client").$Enums.Activity;
        id: number;
        uid: string;
        name: string;
        group: import(".prisma/client").$Enums.ExpenseGroup;
        addsToGoods: boolean;
        vehicleLink: boolean;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>>;
    create(dto: CategoryDto): Promise<{
        activity: import(".prisma/client").$Enums.Activity;
        id: number;
        uid: string;
        name: string;
        group: import(".prisma/client").$Enums.ExpenseGroup;
        addsToGoods: boolean;
        vehicleLink: boolean;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
    update(id: string, dto: CategoryDto): import(".prisma/client").Prisma.Prisma__ExpenseCategoryClient<{
        activity: import(".prisma/client").$Enums.Activity;
        id: number;
        uid: string;
        name: string;
        group: import(".prisma/client").$Enums.ExpenseGroup;
        addsToGoods: boolean;
        vehicleLink: boolean;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string): Promise<{
        ok: boolean;
        archived: boolean;
    }>;
}
