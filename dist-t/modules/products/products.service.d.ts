import { InvoiceKind } from '@prisma/client';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateProductDto, MergeProductsDto, UpdateProductDto } from './dto/products.dto';
import { ProductsRepository } from './products.repository';
import { BalancesService } from '../balances/balances.service';
import { type DeleteMode } from '../../common/delete-mode';
export declare class ProductsService {
    private repo;
    private balances;
    constructor(repo: ProductsRepository, balances: BalancesService);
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
    lastPrices(kind: InvoiceKind): Promise<{
        productId: string;
        price: number;
        date: Date;
    }[]>;
    stock(uid: string): Promise<{
        onHand: number;
    }>;
    movements(uid: string): Promise<{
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
    remove(id: string, mode: DeleteMode): Promise<{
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
