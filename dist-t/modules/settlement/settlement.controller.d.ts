import { Requester, SettlementService } from './settlement.service';
import { CreatePartnerDto, CreatePriceListDto, PartnerUpsertDto, SelectInvoicesDto, SelectManifestsDto, ShippingAmountDto, SetItemWeekDto, UpdatePartnerVehicleDto, UpdatePriceListDto, CapitalMovementDto, FixedRateDto, PostedItemDto, ItemQtyDto, PartnerPaymentDto, PostItemsDto, SelectItemsDto } from './dto/settlement.dto';
export declare class SettlementController {
    private service;
    constructor(service: SettlementService);
    report(): Promise<{
        rows: {
            id: string;
            name: string;
            shareBasis: string;
            active: boolean;
            capital: number;
            dues: number;
            paid: number;
            balance: number;
        }[];
        totals: {
            capital: number;
            dues: number;
            paid: number;
            balance: number;
        };
    }>;
    partners(me: Requester): Promise<{
        id: string;
        name: string;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
        note: string | null;
        suppliers: {
            id: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
        }[];
        user: {
            id: string;
            name: string;
            username: string | null;
        } | null;
    }[]>;
    createPartner(dto: CreatePartnerDto): Promise<{
        id: string;
        name: string;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
        note: string | null;
        suppliers: {
            id: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
        }[];
        user: {
            id: string;
            name: string;
            username: string | null;
        } | null;
    }>;
    updatePartner(id: string, dto: PartnerUpsertDto): Promise<{
        id: string;
        name: string;
        shareBasis: import(".prisma/client").$Enums.ShareBasis;
        capital: number;
        cartonExpense: number;
        shippingEnabled: boolean;
        active: boolean;
        note: string | null;
        suppliers: {
            id: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
        }[];
        user: {
            id: string;
            name: string;
            username: string | null;
        } | null;
    }>;
    deletePartner(id: string): Promise<{
        ok: boolean;
    }>;
    priceLists(partnerId: string, me: Requester): Promise<{
        id: string;
        supplier: {
            id: string;
            name: string;
        };
        weekStart: string;
        weekEnd: string;
        note: string | null;
        itemCount: number;
        latest: boolean;
        items: {
            id: string;
            productId: string;
            productName: string;
            unit: string | null;
            price: number;
        }[];
        createdAt: Date;
        updatedAt: Date;
    }[]>;
    products(partnerId: string, me: Requester, supplierId?: string): Promise<{
        id: string;
        name: string;
        unit: string | null;
        hidden: boolean;
        lastPurchasePrice: number | null;
        lastPurchaseCurrency: string;
        lastListPrice: number | null;
    }[]>;
    createPriceList(partnerId: string, dto: CreatePriceListDto, me: Requester): Promise<{
        id: string;
        weekStart: string;
        weekEnd: string;
        itemCount: number;
    }>;
    updatePriceList(partnerId: string, id: string, dto: UpdatePriceListDto, me: Requester): Promise<{
        id: string;
        weekStart: string;
        weekEnd: string;
        itemCount: number;
    }>;
    capital(partnerId: string, me: Requester): Promise<{
        opening: number;
        movements: number;
        current: number;
        entries: {
            id: string;
            date: Date;
            amount: number;
            note: string | null;
            createdByName: string | null;
            createdAt: Date;
        }[];
    }>;
    addCapital(partnerId: string, dto: CapitalMovementDto, me: Requester): Promise<{
        opening: number;
        movements: number;
        current: number;
        entries: {
            id: string;
            date: Date;
            amount: number;
            note: string | null;
            createdByName: string | null;
            createdAt: Date;
        }[];
    }>;
    deleteCapital(partnerId: string, id: string, me: Requester): Promise<{
        opening: number;
        movements: number;
        current: number;
        entries: {
            id: string;
            date: Date;
            amount: number;
            note: string | null;
            createdByName: string | null;
            createdAt: Date;
        }[];
    }>;
    fixed(partnerId: string, me: Requester): Promise<{
        id: string;
        kind: import("./settlement-items.repository").DocKind;
        invoiceId: string;
        productId: string;
        approved: boolean;
        priced: boolean;
        posted: boolean;
        posting: {
            id: string;
            no: number;
            date: Date;
        } | null;
        unitPrice: number | null;
        invoiceNo: string;
        date: Date;
        supplierName: string;
        buyer: string | null;
        currency: string;
        productName: string;
        unit: string | null;
        qty: number;
        docQty: number;
        partial: boolean;
        maxQty: number;
        value: number | null;
        rate: number | null;
        percent: number | null;
        amount: number | null;
    }[]>;
    searchItems(partnerId: string, me: Requester, q: string, from?: string, to?: string): Promise<{
        items: {
            qty: number;
            left: number;
            picks: {
                id: string;
                qty: number;
                approved: boolean;
                posted: boolean;
            }[];
            productId: string;
            productName: string;
            unit: string | null;
        }[];
        kind: import("./settlement-items.repository").DocKind;
        invoiceId: string;
        invoiceNo: string;
        date: Date;
        supplierName: string;
        buyer: string | null;
    }[]>;
    addItems(partnerId: string, dto: SelectItemsDto, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    removeItem(partnerId: string, itemId: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    setItemQty(partnerId: string, itemId: string, dto: ItemQtyDto, me: Requester): Promise<{
        id: string;
        kind: import("./settlement-items.repository").DocKind;
        invoiceId: string;
        productId: string;
        approved: boolean;
        priced: boolean;
        posted: boolean;
        posting: {
            id: string;
            no: number;
            date: Date;
        } | null;
        unitPrice: number | null;
        invoiceNo: string;
        date: Date;
        supplierName: string;
        buyer: string | null;
        currency: string;
        productName: string;
        unit: string | null;
        qty: number;
        docQty: number;
        partial: boolean;
        maxQty: number;
        value: number | null;
        rate: number | null;
        percent: number | null;
        amount: number | null;
    }>;
    setItemRate(partnerId: string, itemId: string, dto: FixedRateDto, me: Requester): Promise<{
        id: string;
        kind: import("./settlement-items.repository").DocKind;
        invoiceId: string;
        productId: string;
        approved: boolean;
        priced: boolean;
        posted: boolean;
        posting: {
            id: string;
            no: number;
            date: Date;
        } | null;
        unitPrice: number | null;
        invoiceNo: string;
        date: Date;
        supplierName: string;
        buyer: string | null;
        currency: string;
        productName: string;
        unit: string | null;
        qty: number;
        docQty: number;
        partial: boolean;
        maxQty: number;
        value: number | null;
        rate: number | null;
        percent: number | null;
        amount: number | null;
    }>;
    editPosted(partnerId: string, itemId: string, dto: PostedItemDto, me: Requester): Promise<{
        id: string;
        kind: import("./settlement-items.repository").DocKind;
        invoiceId: string;
        productId: string;
        approved: boolean;
        priced: boolean;
        posted: boolean;
        posting: {
            id: string;
            no: number;
            date: Date;
        } | null;
        unitPrice: number | null;
        invoiceNo: string;
        date: Date;
        supplierName: string;
        buyer: string | null;
        currency: string;
        productName: string;
        unit: string | null;
        qty: number;
        docQty: number;
        partial: boolean;
        maxQty: number;
        value: number | null;
        rate: number | null;
        percent: number | null;
        amount: number | null;
    }>;
    post(partnerId: string, dto: PostItemsDto, me: Requester): Promise<{
        ok: boolean;
        id: string;
        no: number;
        count: number;
        amount: number;
    }>;
    posting(partnerId: string, id: string, me: Requester): Promise<{
        id: string;
        no: number;
        date: Date;
        note: string | null;
        total: number;
        items: {
            id: string;
            kind: import("./settlement-items.repository").DocKind;
            invoiceId: string;
            productId: string;
            approved: boolean;
            priced: boolean;
            posted: boolean;
            posting: {
                id: string;
                no: number;
                date: Date;
            } | null;
            unitPrice: number | null;
            invoiceNo: string;
            date: Date;
            supplierName: string;
            buyer: string | null;
            currency: string;
            productName: string;
            unit: string | null;
            qty: number;
            docQty: number;
            partial: boolean;
            maxQty: number;
            value: number | null;
            rate: number | null;
            percent: number | null;
            amount: number | null;
        }[];
        vehicles: {
            approved: boolean;
            priced: boolean;
            posted: boolean;
            posting: {
                id: string;
                no: number;
                date: Date;
            } | null;
            amount: number | null;
            profit: number | null;
            id: string;
            no: string;
            date: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
            driverName: string | null;
            clientName: string | null;
            invoiceNo: string | null;
        }[];
    }>;
    deletePosting(partnerId: string, id: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    statement(partnerId: string, me: Requester): Promise<{
        partner: {
            id: string;
            name: string;
            shareBasis: import(".prisma/client").$Enums.ShareBasis;
            capital: number;
            cartonExpense: number;
            shippingEnabled: boolean;
            active: boolean;
            note: string | null;
            suppliers: {
                id: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            }[];
            user: {
                id: string;
                name: string;
                username: string | null;
            } | null;
        };
        capital: number;
        dues: number;
        paid: number;
        total: number;
        entries: {
            id: string | null;
            kind: "CAPITAL" | "PAYMENT" | "DUE";
            capital: boolean;
            posting: boolean;
            date: Date;
            label: string;
            source: string;
            amount: number;
            balance: number;
        }[];
    }>;
    payments(partnerId: string, me: Requester): Promise<{
        total: number;
        entries: {
            id: string;
            date: Date;
            amount: number;
            note: string | null;
            createdByName: string | null;
            createdAt: Date;
        }[];
    }>;
    addPayment(partnerId: string, dto: PartnerPaymentDto, me: Requester): Promise<{
        total: number;
        entries: {
            id: string;
            date: Date;
            amount: number;
            note: string | null;
            createdByName: string | null;
            createdAt: Date;
        }[];
    }>;
    deletePayment(partnerId: string, id: string, me: Requester): Promise<{
        total: number;
        entries: {
            id: string;
            date: Date;
            amount: number;
            note: string | null;
            createdByName: string | null;
            createdAt: Date;
        }[];
    }>;
    overview(partnerId: string, me: Requester): Promise<{
        partner: {
            id: string;
            name: string;
            shareBasis: import(".prisma/client").$Enums.ShareBasis;
            capital: number;
            cartonExpense: number;
            shippingEnabled: boolean;
            active: boolean;
            note: string | null;
            suppliers: {
                id: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            }[];
            user: {
                id: string;
                name: string;
                username: string | null;
            } | null;
        };
        totals: null;
        fixedTotals: {
            capital: number;
            due: number;
            unposted: number;
            unpostedCount: number;
            qty: number;
            items: number;
            needsAmount: number;
            pending: number;
        };
        supplierAccount: {
            party: {
                id: string;
                name: string;
                currency: "USD";
            };
            depositsTotal: number;
            invoicesTotal: number;
            balance: number;
            ledgerBalance: number;
            mixedCurrency: boolean;
            unconvertedInvoices: number;
            deposits: {
                id: string;
                date: Date;
                amount: number;
                depositRate: number;
                egpValue: number;
                agentName: string;
                note: string | null;
            }[];
            invoices: {
                id: string;
                no: string;
                date: Date;
                net: number;
                currency: import(".prisma/client").$Enums.Currency;
                exchangeRate: number | null;
            }[];
        } | null;
        fixed: {
            id: string;
            kind: import("./settlement-items.repository").DocKind;
            invoiceId: string;
            productId: string;
            approved: boolean;
            priced: boolean;
            posted: boolean;
            posting: {
                id: string;
                no: number;
                date: Date;
            } | null;
            unitPrice: number | null;
            invoiceNo: string;
            date: Date;
            supplierName: string;
            buyer: string | null;
            currency: string;
            productName: string;
            unit: string | null;
            qty: number;
            docQty: number;
            partial: boolean;
            maxQty: number;
            value: number | null;
            rate: number | null;
            percent: number | null;
            amount: number | null;
        }[];
        vehicles: never[];
        shippingTotals: {
            due: number;
            unposted: number;
            unpostedCount: number;
            vehicles: number;
            needsAmount: number;
            pending: number;
        } | null;
        shipping: {
            approved: boolean;
            priced: boolean;
            posted: boolean;
            posting: {
                id: string;
                no: number;
                date: Date;
            } | null;
            amount: number | null;
            profit: number | null;
            id: string;
            no: string;
            date: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
            driverName: string | null;
            clientName: string | null;
            invoiceNo: string | null;
        }[];
    } | {
        partner: {
            id: string;
            name: string;
            shareBasis: import(".prisma/client").$Enums.ShareBasis;
            capital: number;
            cartonExpense: number;
            shippingEnabled: boolean;
            active: boolean;
            note: string | null;
            suppliers: {
                id: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            }[];
            user: {
                id: string;
                name: string;
                username: string | null;
            } | null;
        };
        totals: {
            partnerCapital: number;
            openingCapital: number;
            share: number;
            invoiceShare: number;
            truckShare: number;
            trucks: number;
            trucksNotComputed: number;
            profit: number;
            capital: number;
            sales: number;
            vehicles: number;
            needsRate: number;
            needsPricing: number;
        };
        fixedTotals: null;
        fixed: null;
        supplierAccount: {
            party: {
                id: string;
                name: string;
                currency: "USD";
            };
            depositsTotal: number;
            invoicesTotal: number;
            balance: number;
            ledgerBalance: number;
            mixedCurrency: boolean;
            unconvertedInvoices: number;
            deposits: {
                id: string;
                date: Date;
                amount: number;
                depositRate: number;
                egpValue: number;
                agentName: string;
                note: string | null;
            }[];
            invoices: {
                id: string;
                no: string;
                date: Date;
                net: number;
                currency: import(".prisma/client").$Enums.Currency;
                exchangeRate: number | null;
            }[];
        } | null;
        vehicles: {
            id: string;
            selected: boolean;
            invoiceNo: string;
            date: Date;
            hidden: boolean;
            clientName: string;
            currency: import(".prisma/client").$Enums.Currency;
            exchangeRate: number | null;
            needsRate: boolean;
            noPricePeriod: boolean;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            manifestNo: string | null;
            capital: number;
            salesValue: number | null;
            cartons: number;
            cartonsOverridden: boolean;
            opExpense: number;
            ownCapital: number;
            percent: number;
            grossProfit: number | null;
            profit: number | null;
            share: number | null;
            note: string | null;
            itemCount: number;
            unpricedCount: number;
            needsPricing: boolean;
            warnings: string[];
        }[];
        trucks: {
            salesCount: number;
            id: string;
            invoiceNo: string;
            date: string;
            supplierName: string;
            currency: import(".prisma/client").$Enums.Currency;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            manifestNo: string;
            note: string | null;
            capital: number;
            ownCapital: number;
            percent: number;
            qty: number;
            soldQty: number;
            leftQty: number;
            profit: number | null;
            share: number | null;
            computable: boolean;
            priceDiffs: {
                productName: string;
                prevPrice: number;
                unitPrice: number;
                prevInvoiceNo: string | null;
            }[];
            warnings: string[];
        }[];
        shippingTotals: {
            due: number;
            unposted: number;
            unpostedCount: number;
            vehicles: number;
            needsAmount: number;
            pending: number;
        } | null;
        shipping: {
            approved: boolean;
            priced: boolean;
            posted: boolean;
            posting: {
                id: string;
                no: number;
                date: Date;
            } | null;
            amount: number | null;
            profit: number | null;
            id: string;
            no: string;
            date: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
            driverName: string | null;
            clientName: string | null;
            invoiceNo: string | null;
        }[];
    }>;
    candidates(partnerId: string, me: Requester): Promise<{
        id: string;
        selected: boolean;
        invoiceNo: string;
        date: Date;
        hidden: boolean;
        clientName: string;
        currency: import(".prisma/client").$Enums.Currency;
        exchangeRate: number | null;
        needsRate: boolean;
        noPricePeriod: boolean;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        manifestNo: string | null;
        capital: number;
        salesValue: number | null;
        cartons: number;
        cartonsOverridden: boolean;
        opExpense: number;
        ownCapital: number;
        percent: number;
        grossProfit: number | null;
        profit: number | null;
        share: number | null;
        note: string | null;
        itemCount: number;
        unpricedCount: number;
        needsPricing: boolean;
        warnings: string[];
    }[]>;
    vehicle(partnerId: string, invoiceId: string, me: Requester): Promise<{
        id: string;
        selected: boolean;
        invoiceNo: string;
        date: Date;
        hidden: boolean;
        clientName: string;
        currency: import(".prisma/client").$Enums.Currency;
        exchangeRate: number | null;
        needsRate: boolean;
        noPricePeriod: boolean;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        manifestNo: string | null;
        capital: number;
        salesValue: number | null;
        cartons: number;
        cartonsOverridden: boolean;
        opExpense: number;
        ownCapital: number;
        percent: number;
        grossProfit: number | null;
        profit: number | null;
        share: number | null;
        note: string | null;
        itemCount: number;
        unpricedCount: number;
        needsPricing: boolean;
        warnings: string[];
        lines: import("./settlement.service").VehicleLine[];
    }>;
    select(partnerId: string, dto: SelectInvoicesDto, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    selectAll(partnerId: string, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    updateVehicle(partnerId: string, invoiceId: string, dto: UpdatePartnerVehicleDto, me: Requester): Promise<{
        id: string;
        selected: boolean;
        invoiceNo: string;
        date: Date;
        hidden: boolean;
        clientName: string;
        currency: import(".prisma/client").$Enums.Currency;
        exchangeRate: number | null;
        needsRate: boolean;
        noPricePeriod: boolean;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        manifestNo: string | null;
        capital: number;
        salesValue: number | null;
        cartons: number;
        cartonsOverridden: boolean;
        opExpense: number;
        ownCapital: number;
        percent: number;
        grossProfit: number | null;
        profit: number | null;
        share: number | null;
        note: string | null;
        itemCount: number;
        unpricedCount: number;
        needsPricing: boolean;
        warnings: string[];
        lines: import("./settlement.service").VehicleLine[];
    }>;
    unselect(partnerId: string, invoiceId: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    truckCandidates(partnerId: string, me: Requester): Promise<{
        id: string;
        invoiceNo: string;
        date: string;
        supplierName: string;
        currency: import(".prisma/client").$Enums.Currency;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        manifestNo: string;
        qty: number;
        value: number;
        selected: boolean;
    }[]>;
    truck(partnerId: string, invoiceId: string, me: Requester): Promise<{
        saleShares: {
            invoiceId: string;
            invoiceNo: string;
            date: string;
            profit: number;
            share: number;
        }[];
        id: string;
        invoiceNo: string;
        date: string;
        supplierName: string;
        currency: import(".prisma/client").$Enums.Currency;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        manifestNo: string;
        note: string | null;
        capital: number;
        ownCapital: number;
        percent: number;
        qty: number;
        soldQty: number;
        leftQty: number;
        profit: number | null;
        share: number | null;
        computable: boolean;
        priceDiffs: {
            productName: string;
            prevPrice: number;
            unitPrice: number;
            prevInvoiceNo: string | null;
        }[];
        warnings: string[];
        products: import("./settlement-trucks").TruckProduct[];
        sales: import("./settlement-trucks").TruckSale[];
    }>;
    addTrucks(partnerId: string, dto: SelectInvoicesDto, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    removeTruck(partnerId: string, invoiceId: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    setShippingAmount(partnerId: string, manifestId: string, dto: ShippingAmountDto, me: Requester): Promise<{
        ok: boolean;
    }>;
    shippingCandidates(partnerId: string, me: Requester): Promise<{
        selected: boolean;
        approved: boolean;
        profit: number | null;
        id: string;
        no: string;
        date: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string | null;
        clientName: string | null;
        invoiceNo: string | null;
    }[]>;
    addShipping(partnerId: string, dto: SelectManifestsDto, me: Requester): Promise<{
        added: number;
        skipped: number;
        ok: boolean;
    }>;
    removeShipping(partnerId: string, manifestId: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    setItemWeek(partnerId: string, invoiceId: string, dto: SetItemWeekDto, me: Requester): Promise<{
        ok: boolean;
    }>;
}
