import { PrismaService } from '../../prisma/prisma.service';
import { UpdateInvoiceDto } from './dto/invoices.dto';
import { InvoicesService } from './invoices.service';
export interface InvoiceSnapshot {
    date: string;
    partyName: string;
    warehouseName: string;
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
    paid: number;
    discount: number;
    fake: boolean;
    note: string | null;
    total: number;
}
export declare class InvoiceEditsService {
    private prisma;
    private invoices;
    constructor(prisma: PrismaService, invoices: InvoicesService);
    request(invoiceUid: string, dto: UpdateInvoiceDto, userId?: number): Promise<{
        pending: boolean;
    }>;
    list(): Promise<{
        id: string;
        createdAt: Date;
        requestedBy: string | null;
        invoiceId: string;
        invoiceNo: string;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        partyName: string;
    }[]>;
    detail(uid: string): Promise<{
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
    approve(uid: string): Promise<({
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
    reject(uid: string): Promise<{
        ok: boolean;
    }>;
    private find;
    private snapshot;
}
