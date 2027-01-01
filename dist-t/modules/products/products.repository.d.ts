import { InvoiceKind } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateProductDto, UpdateProductDto } from './dto/products.dto';
export declare class ProductsRepository {
    private prisma;
    constructor(prisma: PrismaService);
    catalog(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        unit: string | null;
        service: boolean;
    }[]>;
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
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
    }>>;
    findOne(id: string): import(".prisma/client").Prisma.Prisma__ProductClient<{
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
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    movements(uid: string): Promise<never[] | {
        items: ({
            invoice: {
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
            } & {
                id: number;
                uid: string;
                hidden: boolean;
                createdAt: Date;
                updatedAt: Date;
                discount: number;
                kind: import(".prisma/client").$Enums.InvoiceKind;
                no: string;
                date: Date;
                partyId: number;
                warehouseId: number;
                currency: import(".prisma/client").$Enums.Currency;
                exchangeRate: number | null;
                paid: number;
                fake: boolean;
                pending: boolean;
                treasuryId: number | null;
                note: string | null;
                commissionAmount: number | null;
                commissionTo: string | null;
            };
        } & {
            id: number;
            uid: string;
            invoiceId: number;
            productId: number;
            qty: number;
            price: number;
            freight: number;
            tea: number;
            freightTreasuryId: number | null;
            freightNote: string | null;
            freightContractorId: number | null;
            freightPaid: number;
            teaTreasuryId: number | null;
            teaNote: string | null;
            commission: number;
            commissionQty: number;
            commissionPrice: number;
            commissionPartyId: number | null;
        })[];
        dealItems: ({
            deal: {
                transactions: {
                    id: number;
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
                supplier: {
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
                updatedAt: Date;
                no: string;
                date: Date;
                exchangeRate: number | null;
                treasuryId: number | null;
                note: string | null;
                clientId: number;
                supplierId: number;
                paidIn: number;
                paidOut: number;
                nawlon: number;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            qty: number;
            price: number;
            freight: number;
            tea: number;
            freightTreasuryId: number | null;
            freightNote: string | null;
            teaTreasuryId: number | null;
            teaNote: string | null;
            commission: number;
            commissionQty: number;
            commissionPrice: number;
            commissionPartyId: number | null;
            dealId: number;
            buyPrice: number;
        })[];
        returnItems: ({
            return: {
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
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            qty: number;
            price: number;
            returnId: number;
        })[];
        adjustments: ({
            warehouse: {
                id: number;
                uid: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
            };
        } & {
            id: number;
            uid: string;
            createdAt: Date;
            productId: number;
            qty: number;
            date: Date;
            warehouseId: number;
            note: string | null;
        })[];
        loans: ({
            returns: {
                id: number;
                uid: string;
                createdAt: Date;
                qty: number;
                date: Date;
                note: string | null;
                returnType: string;
                txId: number | null;
                loanId: number;
                pricePerUnit: number | null;
            }[];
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
            } | null;
            warehouse: {
                id: number;
                uid: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
            };
        } & {
            id: number;
            uid: string;
            createdAt: Date;
            productId: number;
            qty: number;
            date: Date;
            partyId: number | null;
            warehouseId: number;
            note: string | null;
            borrowerName: string | null;
            status: string;
            returnType: string | null;
            returnedQty: number;
            cashReturnedQty: number;
            returnDate: Date | null;
            returnNote: string | null;
        })[];
        rates: import("../../common/usd-fifo").AgentRate[];
    }>;
    lastPrices(kind: InvoiceKind): Promise<{
        productId: string;
        price: number;
        date: Date;
    }[]>;
    create(dto: CreateProductDto): import(".prisma/client").Prisma.Prisma__ProductClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(id: string, dto: UpdateProductDto): import(".prisma/client").Prisma.Prisma__ProductClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    findByUid(id: string): import(".prisma/client").Prisma.Prisma__ProductClient<{
        id: number;
        name: string;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    archive(id: number): import(".prisma/client").Prisma.Prisma__ProductClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    countHardBlockers(id: number): Promise<number>;
    countCascadeEligible(id: number): Promise<number>;
    merge(targetId: number, sourceIds: number[]): Promise<{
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
        merged: string[];
        moved: {
            invoiceItems: number;
            returnItems: number;
            dealItems: number;
            adjustments: number;
            loans: number;
        };
    }>;
    removeCascade(id: number): Promise<{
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
    }>;
}
