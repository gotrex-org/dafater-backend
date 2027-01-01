import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateOrderDto, UpdateOrderDto, ReceiveOrderDto } from './dto/orders.dto';
import { OrdersService } from './orders.service';
export declare class OrdersController {
    private service;
    constructor(service: OrdersService);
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
    myOrders(req: any, q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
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
    myOrder(req: any, dto: {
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
    findAll(q: PaginationQueryDto, done?: string): Promise<import("../../common/pagination").Paginated<{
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
    markDone(id: string): Promise<{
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
}
