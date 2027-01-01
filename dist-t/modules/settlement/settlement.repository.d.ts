import { PrismaService } from '../../prisma/prisma.service';
import { CreatePriceListDto, PriceListItemDto, UpdatePriceListDto } from './dto/settlement.dto';
export declare const DEPOSIT_TX_TYPE = "USD_OUT";
export declare class SettlementRepository {
    private prisma;
    constructor(prisma: PrismaService);
    partners(): import(".prisma/client").Prisma.PrismaPromise<({
        user: {
            uid: string;
            name: string;
            username: string | null;
        } | null;
        suppliers: ({
            supplier: {
                id: number;
                uid: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            };
        } & {
            partnerId: number;
            supplierId: number;
        })[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        partyId: number | null;
        note: string | null;
        userId: number | null;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
    })[]>;
    partnersForUser(userId: number): import(".prisma/client").Prisma.PrismaPromise<({
        user: {
            uid: string;
            name: string;
            username: string | null;
        } | null;
        suppliers: ({
            supplier: {
                id: number;
                uid: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            };
        } & {
            partnerId: number;
            supplierId: number;
        })[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        partyId: number | null;
        note: string | null;
        userId: number | null;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
    })[]>;
    partnerByUid(uid: string): Promise<{
        user: {
            uid: string;
            name: string;
            username: string | null;
        } | null;
        suppliers: ({
            supplier: {
                id: number;
                uid: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            };
        } & {
            partnerId: number;
            supplierId: number;
        })[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        partyId: number | null;
        note: string | null;
        userId: number | null;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
    }>;
    createPartner(data: Record<string, unknown>): import(".prisma/client").Prisma.Prisma__PartnerClient<{
        user: {
            uid: string;
            name: string;
            username: string | null;
        } | null;
        suppliers: ({
            supplier: {
                id: number;
                uid: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            };
        } & {
            partnerId: number;
            supplierId: number;
        })[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        partyId: number | null;
        note: string | null;
        userId: number | null;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    updatePartner(id: number, data: Record<string, unknown>): import(".prisma/client").Prisma.Prisma__PartnerClient<{
        user: {
            uid: string;
            name: string;
            username: string | null;
        } | null;
        suppliers: ({
            supplier: {
                id: number;
                uid: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            };
        } & {
            partnerId: number;
            supplierId: number;
        })[];
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        partyId: number | null;
        note: string | null;
        userId: number | null;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    deletePartner(id: number): import(".prisma/client").Prisma.Prisma__PartnerClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        partyId: number | null;
        note: string | null;
        userId: number | null;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    findPartyByUid(uid: string): Promise<{
        id: number;
        uid: string;
        name: string;
        currency: import(".prisma/client").$Enums.Currency;
    }>;
    findUserByUid(uid: string): Promise<{
        id: number;
        uid: string;
        name: string;
    }>;
    priceLists(supplierIds: number[]): import(".prisma/client").Prisma.PrismaPromise<({
        items: ({
            product: {
                uid: string;
                name: string;
                unit: string | null;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            price: number;
            priceListId: number;
        })[];
        supplier: {
            uid: string;
            name: string;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        supplierId: number;
        weekStart: Date;
        weekEnd: Date;
    })[]>;
    overlappingList(supplierId: number, start: Date, end: Date, exceptUid?: string): import(".prisma/client").Prisma.Prisma__SupplierPriceListClient<{
        uid: string;
        weekStart: Date;
        weekEnd: Date;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    priceListByUid(uid: string): Promise<{
        items: ({
            product: {
                uid: string;
                name: string;
                unit: string | null;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            price: number;
            priceListId: number;
        })[];
        supplier: {
            uid: string;
            name: string;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        supplierId: number;
        weekStart: Date;
        weekEnd: Date;
    }>;
    productIdsByUid(uids: string[]): Promise<Map<string, number>>;
    createPriceList(supplierId: number, weekStart: Date, weekEnd: Date, dto: CreatePriceListDto, items: PriceListItemDto[]): Promise<{
        items: ({
            product: {
                uid: string;
                name: string;
                unit: string | null;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            price: number;
            priceListId: number;
        })[];
        supplier: {
            uid: string;
            name: string;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        supplierId: number;
        weekStart: Date;
        weekEnd: Date;
    }>;
    updatePriceList(uid: string, dto: UpdatePriceListDto, weekStart?: Date, weekEnd?: Date): Promise<{
        items: ({
            product: {
                uid: string;
                name: string;
                unit: string | null;
            };
        } & {
            id: number;
            uid: string;
            productId: number;
            price: number;
            priceListId: number;
        })[];
        supplier: {
            uid: string;
            name: string;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        supplierId: number;
        weekStart: Date;
        weekEnd: Date;
    }>;
    purchaseLines(supplierIds: number[]): import(".prisma/client").Prisma.PrismaPromise<{
        product: {
            id: number;
            uid: string;
            name: string;
            hidden: boolean;
            unit: string | null;
        };
        invoice: {
            id: number;
            date: Date;
            currency: import(".prisma/client").$Enums.Currency;
            exchangeRate: number | null;
        };
        price: number;
    }[]>;
    saleInvoices(productIds: number[] | null, partnerId?: number, onlySelected?: boolean): Promise<({
        party: {
            uid: string;
            name: string;
        };
        items: ({
            product: {
                id: number;
                uid: string;
                name: string;
                unit: string | null;
                service: boolean;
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
        partnerVehicles: {
            id: number;
            uid: string;
            createdAt: Date;
            updatedAt: Date;
            rate: number | null;
            invoiceId: number;
            note: string | null;
            partnerId: number;
            cartons: number | null;
        }[];
        itemWeeks: ({
            priceList: {
                uid: string;
                weekStart: Date;
            };
        } & {
            id: number;
            uid: string;
            createdAt: Date;
            invoiceId: number;
            productId: number;
            priceListId: number;
        })[];
        manifests: {
            uid: string;
            no: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
        }[];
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
    })[]>;
    private rawSaleInvoices;
    sellableInvoiceIdsByUid(uids: string[], productIds: number[] | null): Promise<Map<string, number>>;
    invoiceIdByUid(uid: string): Promise<number>;
    selectInvoices(partnerId: number, invoiceIds: number[]): Promise<number>;
    unselectInvoice(partnerId: number, invoiceId: number): Promise<{
        ok: boolean;
    }>;
    truckCandidates(supplierIds: number[], partnerId: number): import(".prisma/client").Prisma.PrismaPromise<({
        party: {
            name: string;
        };
        items: {
            product: {
                service: boolean;
            };
            qty: number;
            price: number;
        }[];
        partnerTrucks: {
            id: number;
        }[];
        manifests: {
            no: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
        }[];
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
    })[]>;
    truckInvoiceIdsByUid(uids: string[], supplierIds: number[]): Promise<Map<string, number>>;
    addTrucks(partnerId: number, invoiceIds: number[]): Promise<number>;
    removeTruck(partnerId: number, invoiceId: number): Promise<{
        ok: boolean;
    }>;
    trucks(partnerId: number): import(".prisma/client").Prisma.PrismaPromise<({
        invoice: {
            id: number;
            uid: string;
            party: {
                name: string;
            };
            no: string;
            date: Date;
            currency: import(".prisma/client").$Enums.Currency;
            fake: boolean;
            items: {
                product: {
                    id: number;
                    uid: string;
                    name: string;
                    unit: string | null;
                    service: boolean;
                };
                qty: number;
                price: number;
            }[];
            manifests: {
                no: string;
                vehicleNo: string | null;
                vehicleLabel: string | null;
            }[];
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        invoiceId: number;
        note: string | null;
        partnerId: number;
    })[]>;
    fixedDues(invoiceIds: number[]): Promise<Map<string, number>>;
    capitalPartnersWithTrucks(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
    }[]>;
    productFlows(productIds: number[]): Promise<{
        items: {
            id: number;
            invoice: {
                id: number;
                uid: string;
                party: {
                    name: string;
                };
                kind: import(".prisma/client").$Enums.InvoiceKind;
                no: string;
                date: Date;
                currency: import(".prisma/client").$Enums.Currency;
                exchangeRate: number | null;
            };
            productId: number;
            qty: number;
            price: number;
        }[];
        returns: {
            id: number;
            return: {
                invoiceId: number | null;
                kind: import(".prisma/client").$Enums.InvoiceKind;
                date: Date;
            };
            productId: number;
            qty: number;
        }[];
        adjustments: {
            id: number;
            productId: number;
            qty: number;
            date: Date;
        }[];
        loans: {
            id: number;
            returns: {
                id: number;
                qty: number;
                date: Date;
            }[];
            productId: number;
            qty: number;
            date: Date;
            returnedQty: number;
            returnDate: Date | null;
        }[];
    }>;
    purchaseInvoices(productIds: number[] | null, supplierIds: number[], partnerId?: number, onlySelected?: boolean): import(".prisma/client").Prisma.PrismaPromise<({
        party: {
            uid: string;
            name: string;
        };
        items: ({
            product: {
                id: number;
                uid: string;
                name: string;
                unit: string | null;
                service: boolean;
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
        partnerVehicles: {
            id: number;
            uid: string;
            createdAt: Date;
            updatedAt: Date;
            rate: number | null;
            invoiceId: number;
            note: string | null;
            partnerId: number;
            cartons: number | null;
        }[];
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
    })[]>;
    purchasableInvoiceIdsByUid(uids: string[], productIds: number[] | null, supplierIds: number[]): Promise<Map<string, number>>;
    updateVehicle(partnerId: number, invoiceId: number, data: {
        cartons?: number | null;
        rate?: number | null;
        note?: string | null;
    }): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        rate: number | null;
        invoiceId: number;
        note: string | null;
        partnerId: number;
        cartons: number | null;
    }>;
    setItemWeek(invoiceId: number, productId: number, priceListId: number | null): Promise<{
        ok: boolean;
    }>;
    capitalMovements(partnerId: number): import(".prisma/client").Prisma.PrismaPromise<({
        createdBy: {
            uid: string;
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    })[]>;
    capitalMovementByUid(partnerId: number, uid: string): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }>;
    createCapitalMovement(data: {
        partnerId: number;
        date: Date;
        amount: number;
        note: string | null;
        createdById: number | null;
    }): import(".prisma/client").Prisma.Prisma__PartnerCapitalMovementClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    deleteCapitalMovement(id: number): import(".prisma/client").Prisma.Prisma__PartnerCapitalMovementClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    payments(partnerId: number): import(".prisma/client").Prisma.PrismaPromise<({
        createdBy: {
            uid: string;
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    })[]>;
    paymentByUid(partnerId: number, uid: string): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }>;
    createPayment(data: {
        partnerId: number;
        date: Date;
        amount: number;
        note: string | null;
        createdById: number | null;
    }): import(".prisma/client").Prisma.Prisma__PartnerPaymentClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    deletePayment(id: number): import(".prisma/client").Prisma.Prisma__PartnerPaymentClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        treasuryId: number | null;
        note: string | null;
        createdById: number | null;
        partnerId: number;
        amount: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    deposits(supplierId: number): import(".prisma/client").Prisma.PrismaPromise<({
        agent: {
            uid: string;
            name: string;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        date: Date;
        partyId: number | null;
        exchangeRate: number;
        treasuryId: number | null;
        note: string | null;
        agentId: number;
        egpAmount: number;
        usdAmount: number;
        txId: number | null;
    })[]>;
    supplierInvoices(supplierId: number): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        discount: number;
        no: string;
        date: Date;
        currency: import(".prisma/client").$Enums.Currency;
        exchangeRate: number | null;
        items: {
            qty: number;
            price: number;
        }[];
    }[]>;
}
