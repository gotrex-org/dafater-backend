import { InvoiceKind } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateProductDto, MergeProductsDto, UpdateProductDto } from './dto/products.dto';
import { ProductsService } from './products.service';
export declare class ProductsController {
    private service;
    constructor(service: ProductsService);
    publicCatalog(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        unit: string | null;
        service: boolean;
    }[]>;
    catalog(): import(".prisma/client").Prisma.PrismaPromise<{
        uid: string;
        name: string;
        unit: string | null;
        service: boolean;
    }[]>;
    lastPrices(kind: InvoiceKind): Promise<{
        productId: string;
        price: number;
        date: Date;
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
    stock(id: string): Promise<{
        onHand: number;
    }>;
    movements(id: string): Promise<{
        id: string;
        date: Date;
        kind: string;
        party: string | null;
        warehouse: string | null;
        no: string;
        qty: number;
        price: number | null;
        currency: string;
        priceEgp: number | null;
        balance: number | null;
        fake?: boolean;
    }[]>;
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
    merge(dto: MergeProductsDto): Promise<{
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
    remove(id: string, cascade?: string, archive?: string): Promise<{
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
