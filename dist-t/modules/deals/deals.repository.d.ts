import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateDealDto, DealCommissionDto } from './dto/deals.dto';
export declare class DealsRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        no: string;
        date: Date;
        exchangeRate: number | null;
        treasuryId: number | null;
        note: string | null;
        clientId: number;
        supplierId: number;
        paidIn: number;
        paidOut: number;
        nawlon: number;
    }>>;
    findOne(uid: string): Prisma.Prisma__DealClient<{
        driverTrip: {
            uid: string;
            driverName: string;
            departureDate: Date;
        } | null;
        treasury: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            currency: import(".prisma/client").$Enums.Currency;
            opening: number;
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
            productId: number;
            qty: number;
            price: number;
            freight: number;
            tea: number;
            freightTreasuryId: number | null;
            freightNote: string | null;
            teaTreasuryId: number | null;
            teaNote: string | null;
            commission: number;
            commissionQty: number;
            commissionPrice: number;
            commissionPartyId: number | null;
            dealId: number;
            buyPrice: number;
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
            qty: number;
            price: number;
            note: string | null;
            dealId: number;
            chargeTypeId: number;
        })[];
        manifests: {
            uid: string;
            no: string;
            date: Date;
            vehicleNo: string | null;
            driverName: string | null;
        }[];
        client: {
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
        supplier: {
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
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        no: string;
        date: Date;
        exchangeRate: number | null;
        treasuryId: number | null;
        note: string | null;
        clientId: number;
        supplierId: number;
        paidIn: number;
        paidOut: number;
        nawlon: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    create(dto: CreateDealDto, createdById?: number): Promise<({
        driverTrip: {
            uid: string;
            driverName: string;
            departureDate: Date;
        } | null;
        treasury: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            currency: import(".prisma/client").$Enums.Currency;
            opening: number;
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
            productId: number;
            qty: number;
            price: number;
            freight: number;
            tea: number;
            freightTreasuryId: number | null;
            freightNote: string | null;
            teaTreasuryId: number | null;
            teaNote: string | null;
            commission: number;
            commissionQty: number;
            commissionPrice: number;
            commissionPartyId: number | null;
            dealId: number;
            buyPrice: number;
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
            qty: number;
            price: number;
            note: string | null;
            dealId: number;
            chargeTypeId: number;
        })[];
        manifests: {
            uid: string;
            no: string;
            date: Date;
            vehicleNo: string | null;
            driverName: string | null;
        }[];
        client: {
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
        supplier: {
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
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        no: string;
        date: Date;
        exchangeRate: number | null;
        treasuryId: number | null;
        note: string | null;
        clientId: number;
        supplierId: number;
        paidIn: number;
        paidOut: number;
        nawlon: number;
    }) | null>;
    update(uid: string, dto: CreateDealDto, createdById?: number): Promise<({
        driverTrip: {
            uid: string;
            driverName: string;
            departureDate: Date;
        } | null;
        treasury: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            currency: import(".prisma/client").$Enums.Currency;
            opening: number;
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
            productId: number;
            qty: number;
            price: number;
            freight: number;
            tea: number;
            freightTreasuryId: number | null;
            freightNote: string | null;
            teaTreasuryId: number | null;
            teaNote: string | null;
            commission: number;
            commissionQty: number;
            commissionPrice: number;
            commissionPartyId: number | null;
            dealId: number;
            buyPrice: number;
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
            qty: number;
            price: number;
            note: string | null;
            dealId: number;
            chargeTypeId: number;
        })[];
        manifests: {
            uid: string;
            no: string;
            date: Date;
            vehicleNo: string | null;
            driverName: string | null;
        }[];
        client: {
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
        supplier: {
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
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        no: string;
        date: Date;
        exchangeRate: number | null;
        treasuryId: number | null;
        note: string | null;
        clientId: number;
        supplierId: number;
        paidIn: number;
        paidOut: number;
        nawlon: number;
    }) | null>;
    updateCommission(uid: string, dto: DealCommissionDto): Promise<void>;
    remove(id: string): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        no: string;
        date: Date;
        exchangeRate: number | null;
        treasuryId: number | null;
        note: string | null;
        clientId: number;
        supplierId: number;
        paidIn: number;
        paidOut: number;
        nawlon: number;
    }>;
    clientIdOf(uid: string): Prisma.Prisma__DealClient<{
        id: number;
        clientId: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    peekNextNo(clientUid: string): Promise<{
        no: string;
    }>;
    private resolve;
    private buildDealItems;
    private amounts;
    private buildCharges;
    private nextNo;
    private txns;
}
