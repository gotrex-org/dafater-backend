import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateDealDto, DealCommissionDto } from './dto/deals.dto';
import { DealsService } from './deals.service';
export declare class DealsController {
    private service;
    constructor(service: DealsService);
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
    nextNo(clientId: string): Promise<{
        no: string;
    }>;
    findOne(id: string): import(".prisma/client").Prisma.Prisma__DealClient<{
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
    create(dto: CreateDealDto, user: any): Promise<({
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
    updateCommission(id: string, dto: DealCommissionDto): Promise<void>;
    update(id: string, dto: CreateDealDto, user: any): Promise<({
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
}
