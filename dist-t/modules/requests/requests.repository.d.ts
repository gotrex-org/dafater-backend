import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateRequestDto, ReceiveDto } from './dto/requests.dto';
export declare class RequestsRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto, done?: boolean, clientId?: string): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        clientId: number;
        done: boolean;
        doneDate: Date | null;
    }>>;
    create(dto: CreateRequestDto): import(".prisma/client").Prisma.Prisma__RequestClient<{
        items: {
            id: number;
            uid: string;
            name: string;
            qty: number;
            received: number;
            requestId: number;
        }[];
        client: {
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
        note: string | null;
        clientId: number;
        done: boolean;
        doneDate: Date | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    markDone(id: string): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        clientId: number;
        done: boolean;
        doneDate: Date | null;
    }>;
    receive(id: string, dto: ReceiveDto): Promise<({
        items: {
            id: number;
            uid: string;
            name: string;
            qty: number;
            received: number;
            requestId: number;
        }[];
        client: {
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
        note: string | null;
        clientId: number;
        done: boolean;
        doneDate: Date | null;
    }) | null>;
    remove(id: string): import(".prisma/client").Prisma.Prisma__RequestClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        clientId: number;
        done: boolean;
        doneDate: Date | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
