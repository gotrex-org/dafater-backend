import { PrismaService } from '../../prisma/prisma.service';
export declare function normalizeAr(s: string): string;
export type DocKind = 'invoice' | 'deal';
export interface ItemRefInput {
    invoiceId: string;
    productId: string;
    kind?: DocKind;
    qty?: number | null;
}
export interface ItemKey {
    invoiceId: number | null;
    dealId: number | null;
    productId: number;
}
export interface ResolvedItem extends ItemKey {
    docQty: number;
    qty: number | null;
}
export declare const splitRow: (r: {
    id: number;
    qty: number | null;
    postingId: number | null;
    postedQty: number | null;
    postedAmount: number | null;
}) => {
    id: number;
    qty: number | null;
    posted: number | null;
};
export interface PurchaseLine {
    kind: DocKind;
    docId: number;
    docUid: string;
    no: string;
    date: Date;
    supplierName: string;
    buyer: string | null;
    productId: number;
    product: {
        uid: string;
        name: string;
        unit: string | null;
    };
    qty: number;
}
export declare class SettlementItemsRepository {
    private prisma;
    constructor(prisma: PrismaService);
    selected(partnerId: number): import(".prisma/client").Prisma.PrismaPromise<({
        product: {
            uid: string;
            name: string;
            unit: string | null;
        };
        invoice: {
            id: number;
            uid: string;
            transactions: {
                createdBy: {
                    name: string;
                } | null;
            }[];
            party: {
                name: string;
            };
            no: string;
            date: Date;
            currency: import(".prisma/client").$Enums.Currency;
            items: {
                productId: number;
                qty: number;
                price: number;
            }[];
        } | null;
        deal: {
            id: number;
            uid: string;
            transactions: {
                id: number;
                createdBy: {
                    name: string;
                } | null;
            }[];
            no: string;
            date: Date;
            items: {
                productId: number;
                qty: number;
                buyPrice: number;
            }[];
            supplier: {
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            };
        } | null;
        posting: {
            uid: string;
            no: number;
            date: Date;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        rate: number | null;
        invoiceId: number | null;
        productId: number;
        qty: number | null;
        dealId: number | null;
        partnerId: number;
        percent: number | null;
        approved: boolean;
        postingId: number | null;
        postedQty: number | null;
        postedPrice: number | null;
        postedAmount: number | null;
    })[]>;
    purchaseLines(from?: Date, to?: Date): Promise<PurchaseLine[]>;
    marks(partnerId: number, invoiceIds: number[], dealIds: number[]): import(".prisma/client").Prisma.PrismaPromise<{
        id: number;
        uid: string;
        invoiceId: number | null;
        productId: number;
        qty: number | null;
        dealId: number | null;
        approved: boolean;
        postingId: number | null;
        postedQty: number | null;
        postedAmount: number | null;
    }[]>;
    resolve(refs: ItemRefInput[]): Promise<ResolvedItem[]>;
    add(partnerId: number, keys: ResolvedItem[], approved: boolean): Promise<number>;
    byUid(partnerId: number, uid: string): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        rate: number | null;
        invoiceId: number | null;
        productId: number;
        qty: number | null;
        dealId: number | null;
        partnerId: number;
        percent: number | null;
        approved: boolean;
        postingId: number | null;
        postedQty: number | null;
        postedPrice: number | null;
        postedAmount: number | null;
    }>;
    updatePosted(id: number, data: {
        qty: number | null;
        rate: number | null;
        percent: number | null;
        postedQty: number;
        postedAmount: number;
    }): import(".prisma/client").Prisma.Prisma__PartnerItemClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        rate: number | null;
        invoiceId: number | null;
        productId: number;
        qty: number | null;
        dealId: number | null;
        partnerId: number;
        percent: number | null;
        approved: boolean;
        postingId: number | null;
        postedQty: number | null;
        postedPrice: number | null;
        postedAmount: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    setQty(id: number, qty: number | null): import(".prisma/client").Prisma.Prisma__PartnerItemClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        rate: number | null;
        invoiceId: number | null;
        productId: number;
        qty: number | null;
        dealId: number | null;
        partnerId: number;
        percent: number | null;
        approved: boolean;
        postingId: number | null;
        postedQty: number | null;
        postedPrice: number | null;
        postedAmount: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(id: number, data: {
        rate: number | null;
        percent: number | null;
        approved: boolean;
    }): import(".prisma/client").Prisma.Prisma__PartnerItemClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        rate: number | null;
        invoiceId: number | null;
        productId: number;
        qty: number | null;
        dealId: number | null;
        partnerId: number;
        percent: number | null;
        approved: boolean;
        postingId: number | null;
        postedQty: number | null;
        postedPrice: number | null;
        postedAmount: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: number): import(".prisma/client").Prisma.Prisma__PartnerItemClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        rate: number | null;
        invoiceId: number | null;
        productId: number;
        qty: number | null;
        dealId: number | null;
        partnerId: number;
        percent: number | null;
        approved: boolean;
        postingId: number | null;
        postedQty: number | null;
        postedPrice: number | null;
        postedAmount: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    postings(partnerId: number): import(".prisma/client").Prisma.PrismaPromise<({
        createdBy: {
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        no: number;
        date: Date;
        note: string | null;
        createdById: number | null;
        partnerId: number;
    })[]>;
    postingByUid(partnerId: number, uid: string): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        no: number;
        date: Date;
        note: string | null;
        createdById: number | null;
        partnerId: number;
    }>;
    createPosting(partnerId: number, data: {
        date: Date;
        note: string | null;
        createdById: number | null;
    }, items: {
        id: number;
        qty: number;
        price: number | null;
        amount: number;
    }[], manifests?: {
        id: number;
        amount: number;
    }[]): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        no: number;
        date: Date;
        note: string | null;
        createdById: number | null;
        partnerId: number;
    }>;
    deletePosting(id: number): Promise<void>;
}
