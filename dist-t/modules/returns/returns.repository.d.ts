import { InvoiceKind, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateReturnDto, UpdateReturnDto } from './dto/returns.dto';
export declare class ReturnsRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto, kind?: InvoiceKind): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        invoiceId: number | null;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        no: string;
        date: Date;
        partyId: number;
        warehouseId: number;
        treasuryId: number | null;
        note: string | null;
        refund: number;
    }>>;
    findOne(id: string): Prisma.Prisma__ReturnClient<({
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
        warehouse: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
        };
        invoice: {
            uid: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            no: string;
        } | null;
        treasury: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            currency: import(".prisma/client").$Enums.Currency;
            opening: number;
        } | null;
        items: ({
            product: {
                id: number;
                uid: string;
                name: string;
                hidden: boolean;
                createdAt: Date;
                updatedAt: Date;
                price: number;
                unit: string | null;
                service: boolean;
                purchasePrice: number;
                salePrice: number;
                pinSale: boolean;
                pinPurchase: boolean;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            qty: number;
            price: number;
            returnId: number;
        })[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        invoiceId: number | null;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        no: string;
        date: Date;
        partyId: number;
        warehouseId: number;
        treasuryId: number | null;
        note: string | null;
        refund: number;
    }) | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    findByUid(id: string): Prisma.Prisma__ReturnClient<{
        id: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string): Prisma.Prisma__ReturnClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        invoiceId: number | null;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        no: string;
        date: Date;
        partyId: number;
        warehouseId: number;
        treasuryId: number | null;
        note: string | null;
        refund: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    private resolve;
    create(dto: CreateReturnDto, createdById?: number): Promise<({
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
        warehouse: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
        };
        invoice: {
            uid: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            no: string;
        } | null;
        treasury: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            currency: import(".prisma/client").$Enums.Currency;
            opening: number;
        } | null;
        items: ({
            product: {
                id: number;
                uid: string;
                name: string;
                hidden: boolean;
                createdAt: Date;
                updatedAt: Date;
                price: number;
                unit: string | null;
                service: boolean;
                purchasePrice: number;
                salePrice: number;
                pinSale: boolean;
                pinPurchase: boolean;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            qty: number;
            price: number;
            returnId: number;
        })[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        invoiceId: number | null;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        no: string;
        date: Date;
        partyId: number;
        warehouseId: number;
        treasuryId: number | null;
        note: string | null;
        refund: number;
    }) | null>;
    update(uid: string, dto: UpdateReturnDto): Promise<({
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
        warehouse: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
        };
        invoice: {
            uid: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            no: string;
        } | null;
        treasury: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            currency: import(".prisma/client").$Enums.Currency;
            opening: number;
        } | null;
        items: ({
            product: {
                id: number;
                uid: string;
                name: string;
                hidden: boolean;
                createdAt: Date;
                updatedAt: Date;
                price: number;
                unit: string | null;
                service: boolean;
                purchasePrice: number;
                salePrice: number;
                pinSale: boolean;
                pinPurchase: boolean;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            qty: number;
            price: number;
            returnId: number;
        })[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        invoiceId: number | null;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        no: string;
        date: Date;
        partyId: number;
        warehouseId: number;
        treasuryId: number | null;
        note: string | null;
        refund: number;
    }) | null>;
    nextNo(tx: Prisma.TransactionClient, partyId: number): Promise<string>;
    peekNextNo(partyUid: string): Promise<{
        no: string;
    }>;
    private buildTxns;
}
