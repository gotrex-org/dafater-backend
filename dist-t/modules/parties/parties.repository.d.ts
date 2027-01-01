import { PartyRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreatePartyDto, UpdatePartyDto } from './dto/party.dto';
export declare class PartiesRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(q: PaginationQueryDto, role?: PartyRole, includeHidden?: boolean, excludeUids?: string[]): Promise<import("../../common/pagination").Paginated<{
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
    }>>;
    findOneByUid(uid: string): import(".prisma/client").Prisma.Prisma__PartyClient<({
        linkedParty: {
            id: number;
            uid: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
            role: import(".prisma/client").$Enums.PartyRole;
            opening: number;
        } | null;
        linkedFrom: {
            id: number;
            uid: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
            role: import(".prisma/client").$Enums.PartyRole;
            opening: number;
        } | null;
    } & {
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
    }) | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    findRawByUid(uid: string): import(".prisma/client").Prisma.Prisma__PartyClient<{
        id: number;
        uid: string;
        name: string;
        currency: import(".prisma/client").$Enums.Currency;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    lastActivityByParty(): Promise<Record<number, Date | null>>;
    ledgerTransactions(partyIds: number[]): Promise<({
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        invoice: {
            uid: string;
            no: string;
            items: {
                product: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
            manifests: {
                no: string;
                date: Date;
                driverTrips: {
                    arrivalDate: Date | null;
                }[];
            }[];
        } | null;
        return: {
            uid: string;
            no: string;
            items: {
                product: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        deal: {
            uid: string;
            no: string;
            items: {
                product: {
                    name: string;
                };
                qty: number;
                price: number;
                buyPrice: number;
            }[];
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
            manifests: {
                no: string;
                date: Date;
                driverTrips: {
                    arrivalDate: Date | null;
                }[];
            }[];
        } | null;
    } & {
        activity: import(".prisma/client").$Enums.Activity;
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        manifestId: number | null;
        shippingPct: number | null;
        debit: number;
        credit: number;
        invoiceId: number | null;
        date: Date;
        partyId: number | null;
        warehouseId: number | null;
        exchangeRate: number;
        pending: boolean;
        treasuryId: number | null;
        note: string | null;
        returnId: number | null;
        clearanceAgentId: number | null;
        treasuryId2: number | null;
        cashIn: number;
        cashOut: number;
        cashIn2: number;
        cashOut2: number;
        expAmt: number;
        dealId: number | null;
        discountId: number | null;
        freightInvoiceId: number | null;
        freightProductId: number | null;
        createdById: number | null;
        partnerItemId: number | null;
        partnerCapitalId: number | null;
        partnerPaymentId: number | null;
        partnerVehicleId: number | null;
        partnerManifestId: number | null;
        partnerTruckId: number | null;
        partnerTruckSaleId: number | null;
        contractorTripId: number | null;
        contractorLoadId: number | null;
        agentPriced: boolean;
        clientNote: string | null;
        shipKind: string | null;
        manifestAuto: string | null;
        groupId: string | null;
    })[]>;
    countRelated(id: number): Promise<number>;
    archive(id: number): import(".prisma/client").Prisma.Prisma__PartyClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    removeCascade(id: number): Promise<{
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
    }>;
    findOrCreateDirectSaleParty(): Promise<{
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
    }>;
    setLink(uid: string, linkedPartyId: number): import(".prisma/client").Prisma.Prisma__PartyClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    clearLink(uid: string): import(".prisma/client").Prisma.Prisma__PartyClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    create(dto: CreatePartyDto): import(".prisma/client").Prisma.Prisma__PartyClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(id: string, dto: UpdatePartyDto): import(".prisma/client").Prisma.Prisma__PartyClient<{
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
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    renameReferences(oldName: string, newName: string): Promise<void>;
}
