import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateOrderDto, UpdateOrderDto, ReceiveOrderDto } from './dto/orders.dto';
export declare class OrdersRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto, done?: boolean): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }>>;
    create(dto: CreateOrderDto): import(".prisma/client").Prisma.Prisma__OrderClient<{
        items: {
            id: number;
            uid: string;
            name: string;
            qty: number;
            received: number;
            orderId: number;
        }[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    setStatus(id: string, status: OrderStatus): Promise<{
        party: {
            uid: string;
            name: string;
        } | null;
        items: {
            id: number;
            uid: string;
            name: string;
            qty: number;
            received: number;
            orderId: number;
        }[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }>;
    receive(id: string, dto: ReceiveOrderDto): Promise<({
        party: {
            uid: string;
            name: string;
        } | null;
        items: {
            id: number;
            uid: string;
            name: string;
            qty: number;
            received: number;
            orderId: number;
        }[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }) | null>;
    update(id: string, dto: UpdateOrderDto): import(".prisma/client").Prisma.Prisma__OrderClient<{
        items: {
            id: number;
            uid: string;
            name: string;
            qty: number;
            received: number;
            orderId: number;
        }[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string): import(".prisma/client").Prisma.Prisma__OrderClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    findByParty(partyIntId: number, q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }>>;
    createForCustomer(customer: {
        name: string;
        partyIntId: number;
    }, dto: {
        note?: string;
        items: {
            name: string;
            qty: number;
        }[];
    }): import(".prisma/client").Prisma.Prisma__OrderClient<{
        items: {
            id: number;
            uid: string;
            name: string;
            qty: number;
            received: number;
            orderId: number;
        }[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        date: Date;
        partyId: number | null;
        note: string | null;
        status: import(".prisma/client").$Enums.OrderStatus;
        phone: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
