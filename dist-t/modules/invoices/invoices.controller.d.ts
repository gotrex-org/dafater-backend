import { Request } from 'express';
import { InvoiceKind } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateInvoiceDto, UpdateInvoiceDto, CommissionDto, ManifestTabClosedDto, InvoiceArchivedDto } from './dto/invoices.dto';
import { InvoicesService } from './invoices.service';
import { InvoiceEditsService } from './invoice-edits.service';
export declare class InvoicesController {
    private service;
    private edits;
    constructor(service: InvoicesService, edits: InvoiceEditsService);
    findAll(q: PaginationQueryDto, kind?: InvoiceKind, partyId?: string, archived?: string): Promise<{
        data: any[];
        meta: import("../../common/pagination").PageMeta;
    }>;
    nextNo(partyId: string): Promise<{
        no: string;
    }>;
    myInvoices(req: Request): Promise<{
        uid: string;
        no: string;
        date: Date;
        currency: import(".prisma/client").$Enums.Currency;
    }[]>;
    myManifestTabs(req: Request, uid: string): Promise<{
        currency: import(".prisma/client").$Enums.Currency;
        tabs: {
            id: string;
            no: string;
            date: Date;
            clientName: string;
            vehicleLabel: string | null;
            vehicleNo: string | null;
            trailerNo: string | null;
            driverName: string | null;
            status: "pending" | "none" | "arrived";
            note: string | null;
            items: {
                id: string;
                name: string;
                qty: number;
                price: number | null;
                total: number | null;
            }[];
            itemsTotal: number;
            expenses: {
                id: string;
                date: Date;
                note: string | null;
                category: string | null;
                amount: number;
            }[];
            expensesTotal: number;
        }[];
    }>;
    myInvoice(req: Request, uid: string): Promise<{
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
    }>;
    editRequests(): Promise<{
        id: string;
        createdAt: Date;
        requestedBy: string | null;
        invoiceId: string;
        invoiceNo: string;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        partyName: string;
    }[]>;
    editRequest(uid: string): Promise<{
        id: string;
        createdAt: Date;
        requestedBy: string | null;
        invoiceId: string;
        invoiceNo: string;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        before: {
            total: number;
            discount: number;
            date: string;
            paid: number;
            fake: boolean;
            note: string | null;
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
            partyName: string;
            warehouseName: string;
        };
        after: {
            total: number;
            discount: number;
            date: string;
            paid: number;
            fake: boolean;
            note: string | null;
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
            partyName: string;
            warehouseName: string;
        };
    }>;
    approveEdit(uid: string): Promise<({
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
    rejectEdit(uid: string): Promise<{
        ok: boolean;
    }>;
    sheet(id: string): Promise<{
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
    }>;
    setArchived(id: string, dto: InvoiceArchivedDto): Promise<{
        uid: string;
        hidden: boolean;
        no: string;
    }>;
    post(id: string, user: any): Promise<({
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
    manifestTabs(id: string): Promise<{
        currency: import(".prisma/client").$Enums.Currency;
        invoiceNo: string;
        tabs: {
            id: string;
            no: string;
            date: Date;
            clientName: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
            driverName: string | null;
            driverNID: string | null;
            driverPhone: string | null;
            status: "pending" | "none" | "arrived";
            note: string | null;
            closedAt: Date | null;
            closedBy: string | null;
            from: Date;
            to: Date | null;
            items: {
                id: string;
                name: string;
                qty: number;
                price: number | null;
                total: number | null;
            }[];
            itemsTotal: number;
            expenses: {
                id: string;
                date: Date;
                type: string;
                note: string | null;
                category: string | null;
                treasury: string | null;
                amount: number;
                pinned: boolean;
            }[];
            expensesTotal: number;
        }[];
    }>;
    setManifestTabClosed(uid: string, dto: ManifestTabClosedDto, user: any): Promise<{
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
    findOne(id: string): Promise<({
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
    }) | {
        fifo: import("../../common/usd-fifo").FifoInvoiceResult;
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
    }>;
    create(dto: CreateInvoiceDto, user: any): Promise<({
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
    updateCommission(id: string, dto: CommissionDto): Promise<void>;
    update(id: string, dto: UpdateInvoiceDto, user: any): Promise<{
        pending: boolean;
    } | null>;
    remove(id: string, cascade?: string): Promise<{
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
    }>;
}
