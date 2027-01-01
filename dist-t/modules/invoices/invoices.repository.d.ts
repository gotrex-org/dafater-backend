import { InvoiceKind, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateInvoiceDto, UpdateInvoiceDto, CommissionDto } from './dto/invoices.dto';
type Totals = {
    itemsTotal: number;
    chargesTotal: number;
    paid: number;
    discount: number;
};
export declare class InvoicesRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto, kind?: InvoiceKind, partyId?: string, archived?: boolean): Promise<import("../../common/pagination").Paginated<{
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
    }>>;
    findOne(id: string): Prisma.Prisma__InvoiceClient<({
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
        treasury: {
            uid: string;
            name: string;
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
            freightTreasury: {
                uid: string;
                name: string;
            } | null;
            freightContractor: {
                uid: string;
                name: string;
            } | null;
            teaTreasury: {
                uid: string;
                name: string;
            } | null;
            commissionParty: {
                uid: string;
                name: string;
            } | null;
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
        charges: ({
            manifest: {
                uid: string;
                no: string;
            } | null;
            chargeType: {
                uid: string;
                name: string;
            };
        } & {
            id: number;
            uid: string;
            manifestId: number | null;
            invoiceId: number;
            qty: number;
            price: number;
            note: string | null;
            chargeTypeId: number;
        })[];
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
    }) | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    create(dto: CreateInvoiceDto, computed: Totals & {
        isSale: boolean;
        createdById?: number;
    }): Promise<({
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
        treasury: {
            uid: string;
            name: string;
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
            freightTreasury: {
                uid: string;
                name: string;
            } | null;
            freightContractor: {
                uid: string;
                name: string;
            } | null;
            teaTreasury: {
                uid: string;
                name: string;
            } | null;
            commissionParty: {
                uid: string;
                name: string;
            } | null;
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
        charges: ({
            manifest: {
                uid: string;
                no: string;
            } | null;
            chargeType: {
                uid: string;
                name: string;
            };
        } & {
            id: number;
            uid: string;
            manifestId: number | null;
            invoiceId: number;
            qty: number;
            price: number;
            note: string | null;
            chargeTypeId: number;
        })[];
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
    }) | null>;
    update(id: string, dto: UpdateInvoiceDto, computed: Totals & {
        createdById?: number;
    }): Promise<({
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
        treasury: {
            uid: string;
            name: string;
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
            freightTreasury: {
                uid: string;
                name: string;
            } | null;
            freightContractor: {
                uid: string;
                name: string;
            } | null;
            teaTreasury: {
                uid: string;
                name: string;
            } | null;
            commissionParty: {
                uid: string;
                name: string;
            } | null;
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
        charges: ({
            manifest: {
                uid: string;
                no: string;
            } | null;
            chargeType: {
                uid: string;
                name: string;
            };
        } & {
            id: number;
            uid: string;
            manifestId: number | null;
            invoiceId: number;
            qty: number;
            price: number;
            note: string | null;
            chargeTypeId: number;
        })[];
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
    }) | null>;
    updateCommission(uid: string, dto: CommissionDto): Promise<void>;
    sheet(uid: string): Promise<{
        previousBalance: number;
        remaining: number;
        cashTransfer: number;
        expensesTotal: number;
        payments: {
            id: string;
            date: Date;
            type: string;
            note: string | null;
            clientNote: string | null;
            amount: number;
        }[];
        paymentsTotal: number;
        nextInvoiceNo: string | null;
        currency: import(".prisma/client").$Enums.Currency;
    } | null>;
    clientInvoice(partyUid: string, invoiceUid: string): Promise<{
        date: Date;
        currency: import(".prisma/client").$Enums.Currency;
        items: {
            name: string;
            qty: number;
            price: number;
        }[];
        charges: {
            name: string;
            qty: number;
            price: number;
        }[];
        chargesTotal: number;
        itemsTotal: number;
        discount: number;
        previousBalance: number;
        cashTransfer: number;
        expensesTotal: number;
        payments: {
            id: string;
            date: Date;
            amount: number;
            note: string;
        }[];
        paymentsTotal: number;
        remaining: number;
    } | null>;
    private allowedPartyIds;
    clientInvoiceList(partyUid: string): Promise<{
        uid: string;
        no: string;
        date: Date;
        currency: import(".prisma/client").$Enums.Currency;
    }[]>;
    invoiceBelongsToClient(partyUid: string, invoiceUid: string): Promise<boolean>;
    setHidden(uid: string, hidden: boolean): Prisma.Prisma__InvoiceClient<{
        uid: string;
        hidden: boolean;
        no: string;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    findByUid(id: string): Prisma.Prisma__InvoiceClient<{
        id: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    assertRemovable(id: number): Promise<void>;
    partyIdOf(uid: string): Prisma.Prisma__InvoiceClient<{
        id: number;
        partyId: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    countRelatedTransactions(id: number): Prisma.PrismaPromise<number>;
    productIdsOf(uid: string): Promise<number[]>;
    syncLastPrices(productIds: number[]): Promise<void>;
    remove(id: string): Prisma.Prisma__InvoiceClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    nextNo(tx: Prisma.TransactionClient, partyId: number): Promise<string>;
    peekNextNo(partyUid: string): Promise<{
        no: string;
    }>;
    private buildItems;
    private buildCharges;
    private buildTxns;
    invoiceWithManifests(uid: string): Prisma.Prisma__InvoiceClient<{
        id: number;
        uid: string;
        no: string;
        date: Date;
        partyId: number;
        currency: import(".prisma/client").$Enums.Currency;
        items: {
            product: {
                name: string;
            };
            qty: number;
            price: number;
        }[];
        manifests: {
            id: number;
            uid: string;
            no: string;
            date: Date;
            note: string | null;
            items: {
                uid: string;
                name: string;
                qty: number;
            }[];
            driverTrips: {
                arrivalDate: Date | null;
            }[];
            clientName: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
            driverName: string | null;
            driverPhone: string | null;
            driverNID: string | null;
            closedAt: Date | null;
            closedBy: string | null;
        }[];
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    manifestExpenseCandidates(invoiceId: number, partyId: number, manifestIds: number[]): Prisma.PrismaPromise<{
        category: {
            uid: string;
            name: string;
        } | null;
        uid: string;
        type: string;
        manifestId: number | null;
        debit: number;
        date: Date;
        note: string | null;
        treasury: {
            uid: string;
            name: string;
        } | null;
        cashOut: number;
        expAmt: number;
    }[]>;
    manifestForTab(uid: string): Prisma.Prisma__ManifestClient<{
        id: number;
        uid: string;
        invoiceId: number | null;
        no: string;
        closedAt: Date | null;
        closedBy: string | null;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    setManifestClosed(id: number, closedAt: Date | null, closedBy: string | null): Prisma.Prisma__ManifestClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        invoiceId: number | null;
        no: string;
        date: Date;
        note: string | null;
        dealId: number | null;
        clientName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string | null;
        driverPhone: string | null;
        driverNID: string | null;
        clearingAgent: string | null;
        clearingAgentId: number | null;
        vehicleSource: import(".prisma/client").$Enums.VehicleSource;
        shippingOffice: string | null;
        closedAt: Date | null;
        closedBy: string | null;
        loadingAmount: number | null;
        shiftMode: string | null;
        shiftCartons: number;
        shiftPrice: number | null;
        shiftLabor: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
export {};
