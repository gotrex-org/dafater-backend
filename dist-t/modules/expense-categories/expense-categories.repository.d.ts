import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CategoryDto } from './dto/expense-categories.dto';
export declare class ExpenseCategoriesRepository {
    private prisma;
    constructor(prisma: PrismaService);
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
    findByName(name: string): import(".prisma/client").Prisma.Prisma__ExpenseCategoryClient<{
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
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    create(dto: CategoryDto): import(".prisma/client").Prisma.Prisma__ExpenseCategoryClient<{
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
    restore(id: number, dto: CategoryDto): import(".prisma/client").Prisma.Prisma__ExpenseCategoryClient<{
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
    usage(uid: string): Promise<{
        id: number;
        used: boolean;
    } | null>;
    archive(id: number): import(".prisma/client").Prisma.Prisma__ExpenseCategoryClient<{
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
    remove(id: string): import(".prisma/client").Prisma.Prisma__ExpenseCategoryClient<{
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
}
