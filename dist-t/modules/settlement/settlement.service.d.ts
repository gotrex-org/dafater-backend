import { BalancesService } from '../balances/balances.service';
import { SettlementRepository } from './settlement.repository';
import { DocKind, SettlementItemsRepository } from './settlement-items.repository';
import { SettlementLedgerRepository } from './settlement-ledger.repository';
import { SettlementTrucks } from './settlement-trucks';
import { SettlementShipping } from './settlement-shipping';
import { CreatePartnerDto, CreatePriceListDto, PartnerUpsertDto, SelectInvoicesDto, SetItemWeekDto, UpdatePartnerVehicleDto, UpdatePriceListDto, FixedRateDto, PostedItemDto, SelectItemsDto, SelectManifestsDto, ShippingAmountDto } from './dto/settlement.dto';
export interface Requester {
    intId: number;
    admin: boolean;
}
export interface VehicleLine {
    id: string;
    productId: string;
    productName: string;
    unit: string | null;
    qty: number;
    salePrice: number | null;
    purchasePrice: number | null;
    capital: number | null;
    profit: number | null;
    weekId: string | null;
    weekStart: string | null;
    weekEnd: string | null;
    weekForced: boolean;
}
type PartnerRow = Awaited<ReturnType<SettlementRepository['partnerByUid']>>;
export declare class SettlementService {
    private repo;
    private items;
    private ledger;
    private balances;
    private trucks;
    private shipping;
    constructor(repo: SettlementRepository, items: SettlementItemsRepository, ledger: SettlementLedgerRepository, balances: BalancesService, trucks: SettlementTrucks, shipping: SettlementShipping);
    private present;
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
    private access;
    private supplierIds;
    private usesPriceLists;
    private requireSuppliersForLists;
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
    updatePartner(uid: string, dto: PartnerUpsertDto): Promise<{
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
    private partnerData;
    deletePartner(uid: string): Promise<{
        ok: boolean;
    }>;
    private weeks;
    private weekFor;
    private periodFor;
    priceLists(partnerUid: string, me: Requester): Promise<{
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
    private assertPeriodFree;
    private resolveListSupplier;
    private assertListScope;
    createPriceList(partnerUid: string, dto: CreatePriceListDto, me: Requester): Promise<{
        id: string;
        weekStart: string;
        weekEnd: string;
        itemCount: number;
    }>;
    updatePriceList(partnerUid: string, uid: string, dto: UpdatePriceListDto, me: Requester): Promise<{
        id: string;
        weekStart: string;
        weekEnd: string;
        itemCount: number;
    }>;
    private scopeProducts;
    products(partnerUid: string, me: Requester, supplierUid?: string): Promise<{
        id: string;
        name: string;
        unit: string | null;
        hidden: boolean;
        lastPurchasePrice: number | null;
        lastPurchaseCurrency: string;
        lastListPrice: number | null;
    }[]>;
    private computeVehicle;
    private vehicles;
    private capitalAt;
    overview(partnerUid: string, me: Requester): Promise<{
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
            kind: DocKind;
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
    private truckSummary;
    truckCandidates(partnerUid: string, me: Requester): Promise<{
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
    addTrucks(partnerUid: string, dto: SelectInvoicesDto, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    removeTruck(partnerUid: string, invoiceUid: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    private shippingOn;
    private requireShipping;
    private shippingForViewer;
    shippingCandidates(partnerUid: string, me: Requester): Promise<{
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
    addShipping(partnerUid: string, dto: SelectManifestsDto, me: Requester): Promise<{
        added: number;
        skipped: number;
        ok: boolean;
    }>;
    removeShipping(partnerUid: string, manifestUid: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    setShippingAmount(partnerUid: string, manifestUid: string, dto: ShippingAmountDto, me: Requester): Promise<{
        ok: boolean;
    }>;
    truck(partnerUid: string, invoiceUid: string, me: Requester): Promise<{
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
    private fixedItems;
    private docLabel;
    private forViewer;
    fixedList(partnerUid: string, me: Requester): Promise<{
        id: string;
        kind: DocKind;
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
    private requireFixedBasis;
    searchItems(partnerUid: string, q: string, from: string | undefined, to: string | undefined, me: Requester): Promise<{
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
        kind: DocKind;
        invoiceId: string;
        invoiceNo: string;
        date: Date;
        supplierName: string;
        buyer: string | null;
    }[]>;
    addItems(partnerUid: string, dto: SelectItemsDto, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    private checkQty;
    setItemQty(partnerUid: string, itemUid: string, qty: number | null | undefined, me: Requester): Promise<{
        id: string;
        kind: DocKind;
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
    removeItem(partnerUid: string, itemUid: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    setItemRate(partnerUid: string, itemUid: string, dto: FixedRateDto, me: Requester): Promise<{
        id: string;
        kind: DocKind;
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
    private checkRate;
    editPosted(partnerUid: string, itemUid: string, dto: PostedItemDto, me: Requester): Promise<{
        id: string;
        kind: DocKind;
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
    postItems(partnerUid: string, dto: {
        date?: string;
        note?: string;
    }, me: Requester): Promise<{
        ok: boolean;
        id: string;
        no: number;
        count: number;
        amount: number;
    }>;
    deletePosting(partnerUid: string, postingUid: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    private syncCapitalAfterFixed;
    postingDetail(partnerUid: string, postingUid: string, me: Requester): Promise<{
        id: string;
        no: number;
        date: Date;
        note: string | null;
        total: number;
        items: {
            id: string;
            kind: DocKind;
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
    capital(partnerUid: string, me: Requester): Promise<{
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
    addCapitalMovement(partnerUid: string, dto: {
        date: string;
        amount: number;
        note?: string;
        treasuryId?: string;
        settle?: boolean;
    }, me: Requester): Promise<{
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
    private moneyTreasury;
    deleteCapitalMovement(partnerUid: string, uid: string, me: Requester): Promise<{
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
    payments(partnerUid: string, me: Requester): Promise<{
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
    addPayment(partnerUid: string, dto: {
        date: string;
        amount: number;
        note?: string;
        treasuryId?: string;
    }, me: Requester): Promise<{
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
    deletePayment(partnerUid: string, uid: string, me: Requester): Promise<{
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
    statement(partnerUid: string, me: Requester): Promise<{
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
    private buildStatement;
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
    syncLedger(partner: PartnerRow, items?: Awaited<ReturnType<SettlementService['fixedItems']>>, computedTrucks?: Awaited<ReturnType<SettlementTrucks['compute']>>, computedShipping?: Awaited<ReturnType<SettlementShipping['list']>>): Promise<void>;
    syncAllFixed(): Promise<void>;
    vehicle(partnerUid: string, invoiceUid: string, me: Requester): Promise<{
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
        lines: VehicleLine[];
    }>;
    candidates(partnerUid: string, me: Requester): Promise<{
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
    private requireCapitalBasis;
    selectInvoices(partnerUid: string, dto: SelectInvoicesDto, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    selectAll(partnerUid: string, me: Requester): Promise<{
        ok: boolean;
        added: number;
        skipped: number;
    }>;
    unselectInvoice(partnerUid: string, invoiceUid: string, me: Requester): Promise<{
        ok: boolean;
    }>;
    updateVehicle(partnerUid: string, invoiceUid: string, dto: UpdatePartnerVehicleDto, me: Requester): Promise<{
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
        lines: VehicleLine[];
    }>;
    setItemWeek(partnerUid: string, invoiceUid: string, dto: SetItemWeekDto, me: Requester): Promise<{
        ok: boolean;
    }>;
    supplierAccount(partner: PartnerRow): Promise<{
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
    } | null>;
}
export {};
