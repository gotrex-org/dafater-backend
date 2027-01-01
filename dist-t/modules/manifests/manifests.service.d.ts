import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CartonsTopupDto, CreateManifestDto, LoadingPaymentDto, ShippingExpenseDto, UpdateManifestDto } from './dto/manifests.dto';
import { ManifestsRepository } from './manifests.repository';
import { DriversService } from '../drivers/drivers.service';
export declare class ManifestsService {
    private repo;
    private driversService;
    private prisma;
    constructor(repo: ManifestsRepository, driversService: DriversService, prisma: PrismaService);
    shippingGrid(from?: string, to?: string): Promise<{
        id: string;
        no: string;
        date: Date;
        clientName: string;
        vehicleNo: string | null;
        trailerNo: string | null;
        vehicleLabel: string | null;
        driverName: string | null;
        invoice: {
            id: string;
            no: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            currency: import(".prisma/client").$Enums.Currency;
        } | null;
        deal: {
            id: string;
            no: string;
        } | null;
        revenue: number;
        freight: {
            total: number;
            lines: {
                amount: number;
            }[];
        };
        customs: {
            total: number;
            lines: {
                amount: number;
            }[];
        };
        loading: {
            total: number;
            lines: {
                amount: number;
            }[];
        };
        shifting: {
            total: number;
            lines: {
                amount: number;
            }[];
        };
        eviction: {
            total: number;
            lines: {
                amount: number;
            }[];
        };
        other: {
            total: number;
            lines: {
                amount: number;
            }[];
        };
        costs: number;
        profit: number;
    }[]>;
    addShippingExpense(uid: string, dto: ShippingExpenseDto, createdById?: number): Promise<{
        id: string;
        summary: string;
    }>;
    private addLoading;
    private accountStatement;
    loadingStatement(from?: string, to?: string): Promise<{
        loaded: number;
        paid: number;
        rows: {
            id: string;
            date: Date;
            type: string;
            note: string | null;
            kind: "LOADING" | "SHIFTING" | "OTHER" | "PAYMENT";
            auto: boolean;
            credit: number;
            debit: number;
            balance: number;
            treasury: string | null;
            manifest: {
                uid: string;
                no: string;
                items: {
                    name: string;
                    qty: number;
                }[];
                clientName: string;
                vehicleNo: string | null;
                vehicleLabel: string | null;
                trailerNo: string | null;
                shiftCartons: number;
                shiftPrice: number | null;
                shiftLabor: number | null;
            } | null;
        }[];
        account: {
            id: string;
            name: string;
        };
        opening: number;
        closing: number;
        balance: number;
    }>;
    cartonsStatement(from?: string, to?: string): Promise<{
        price: number;
        added: number;
        used: number;
        rows: {
            id: string;
            date: Date;
            type: string;
            note: string | null;
            kind: "SHIFTING" | "OTHER" | "TOPUP";
            added: number;
            used: number;
            balance: number;
            treasury: string | null;
            payer: string | null;
            manifest: {
                uid: string;
                no: string;
                items: {
                    name: string;
                    qty: number;
                }[];
                clientName: string;
                vehicleNo: string | null;
                vehicleLabel: string | null;
                trailerNo: string | null;
                shiftCartons: number;
                shiftPrice: number | null;
                shiftLabor: number | null;
            } | null;
        }[];
        account: {
            id: string;
            name: string;
        };
        opening: number;
        closing: number;
        balance: number;
    }>;
    topupCartons(dto: CartonsTopupDto, createdById?: number): Promise<{
        id: string;
        summary: string;
    }>;
    removeCartonsTopup(txUid: string): Promise<{
        ok: boolean;
        summary: string;
    }>;
    shiftPreview(q: {
        invoiceId?: string;
        dealId?: string;
        manifestId?: string;
        load?: string;
    }): Promise<{
        price: number;
        labor: number;
        usedElsewhere: number;
        cartons: number;
        qty: number;
        total: number;
    }>;
    private normalizeCosts;
    payLoading(dto: LoadingPaymentDto, createdById?: number): Promise<{
        id: string;
        summary: string;
    }>;
    removeLoadingPayment(txUid: string): Promise<{
        ok: boolean;
        summary: string;
    }>;
    removeShippingExpense(txUid: string): Promise<{
        ok: boolean;
        summary: string;
    }>;
    shipping(uid: string): Promise<{
        id: string;
        no: string;
        date: Date;
        clientName: string;
        vehicleNo: string | null;
        trailerNo: string | null;
        vehicleLabel: string | null;
        driverName: string | null;
        vehicleSource: import(".prisma/client").$Enums.VehicleSource;
        invoice: {
            id: string;
            no: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            currency: import(".prisma/client").$Enums.Currency;
        } | null;
        deal: {
            id: string;
            no: string;
        } | null;
        revenue: {
            id: string;
            name: string;
            qty: number;
            price: number;
            total: number;
            note: string | null;
            invoiceNo: string | null;
        }[];
        revenueTotal: number;
        unassignedCharges: {
            id: string;
            name: string;
            qty: number;
            price: number;
            total: number;
            note: string | null;
            invoiceNo: string | null;
        }[];
        rent: {
            total: number;
            lines: {
                id: string;
                driverName: string;
                amount: number;
                departureDate: Date;
                arrivalDate: Date | null;
            }[];
        };
        customs: {
            total: number;
            lines: {
                id: string;
                date: Date;
                amount: number;
                office: {
                    uid: string;
                    name: string;
                } | null;
                note: string | null;
            }[];
        };
        freight: {
            total: number;
            lines: {
                id: string;
                date: Date;
                amount: number;
                note: string | null;
                treasury: string | null;
                invoiceNo: string;
            }[];
            shared: boolean;
        };
        vehicleExpenses: {
            total: number;
            lines: {
                id: string;
                date: Date;
                category: string | null;
                kind: "LOADING" | "SHIFTING" | "EVICTION" | "OTHER";
                amount: number;
                auto: boolean;
                note: string | null;
                treasury: string | null;
            }[];
            byCategory: {
                name: string;
                total: number;
            }[];
        };
        otherExpenses: {
            total: number;
            lines: {
                id: string;
                date: Date;
                category: string | null;
                kind: "LOADING" | "SHIFTING" | "EVICTION" | "OTHER";
                amount: number;
                auto: boolean;
                note: string | null;
                treasury: string | null;
            }[];
        };
        costs: number;
        profit: number;
    }>;
    assignCharge(uid: string, chargeUid: string, assign: boolean): Promise<{
        ok: boolean;
    }>;
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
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
    }>>;
    findOne(id: string): Promise<any>;
    findForParty(partyUid: string): Promise<({
        invoice: {
            uid: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            no: string;
            date: Date;
        } | null;
        deal: {
            uid: string;
            no: string;
            date: Date;
        } | null;
        items: {
            id: number;
            uid: string;
            name: string;
            manifestId: number;
            qty: number;
        }[];
        driverTrips: {
            arrivalDate: Date | null;
        }[];
    } & {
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
    })[]>;
    create(dto: CreateManifestDto, createdById?: number): Promise<{
        invoice: {
            uid: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            no: string;
            date: Date;
        } | null;
        deal: {
            uid: string;
            no: string;
            date: Date;
        } | null;
        items: {
            id: number;
            uid: string;
            name: string;
            manifestId: number;
            qty: number;
        }[];
    } & {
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
    }>;
    peekNextNo(clientName: string): Promise<{
        no: string;
    }>;
    update(id: string, dto: UpdateManifestDto, createdById?: number): Promise<{
        invoice: {
            uid: string;
            kind: import(".prisma/client").$Enums.InvoiceKind;
            no: string;
            date: Date;
        } | null;
        deal: {
            uid: string;
            no: string;
            date: Date;
        } | null;
        items: {
            id: number;
            uid: string;
            name: string;
            manifestId: number;
            qty: number;
        }[];
    } & {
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
    }>;
    private assertDocFree;
    linkedDocs(clientName: string, manifestUid?: string): Promise<({
        docId: string;
        type: "invoice";
        by: string | null;
    } | {
        docId: string;
        type: "deal";
        by: string | null;
    })[]>;
    private assertDocForClient;
    remove(id: string): Promise<{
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
    }>;
}
