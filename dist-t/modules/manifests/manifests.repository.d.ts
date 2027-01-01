import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateManifestDto, UpdateManifestDto } from './dto/manifests.dto';
export declare class ManifestsRepository {
    private prisma;
    constructor(prisma: PrismaService);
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
    findOne(id: string): import(".prisma/client").Prisma.Prisma__ManifestClient<({
        transactions: {
            credit: number;
        }[];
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
            uid: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
            driverName: string;
            departureDate: Date;
            agreedFreight: number;
            arrivalDate: Date | null;
        }[];
        clearingAgentParty: {
            uid: string;
            name: string;
        } | null;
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
    }) | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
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
    create(dto: CreateManifestDto, finalNo: string): Promise<{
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
    nextNoForClient(clientName?: string): Promise<string>;
    update(id: string, dto: UpdateManifestDto): Promise<{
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
