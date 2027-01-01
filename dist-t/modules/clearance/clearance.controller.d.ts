import { AddCashClearanceDto, AddClearanceExpenseDto, ArchiveClearanceAgentDto, ClearanceAgentDto, ClearanceAgentsQueryDto, ClearanceQueryDto, PayClearanceAgentDto, UpdateClearanceAgentDto, UpdateClearanceMovementDto } from './dto/clearance.dto';
import { ClearanceService } from './clearance.service';
export declare class ClearanceController {
    private service;
    constructor(service: ClearanceService);
    agents(q: ClearanceAgentsQueryDto): Promise<{
        supplier: {
            uid: string;
            name: string;
        } | null;
        id: number;
        uid: string;
        name: string;
        hidden: boolean;
        note: string | null;
        phone: string | null;
        opening: number;
    }[]>;
    createAgent(dto: ClearanceAgentDto): Promise<{
        uid: string;
        name: string;
        hidden: boolean;
        note: string | null;
        phone: string | null;
        clearanceSupplier: {
            uid: string;
            name: string;
        } | null;
    }>;
    updateAgent(id: string, dto: UpdateClearanceAgentDto): Promise<{
        uid: string;
        name: string;
        hidden: boolean;
        note: string | null;
        phone: string | null;
        clearanceSupplier: {
            uid: string;
            name: string;
        } | null;
    }>;
    archiveAgent(id: string, dto: ArchiveClearanceAgentDto): Promise<{
        uid: string;
        name: string;
        hidden: boolean;
        note: string | null;
        phone: string | null;
        clearanceSupplier: {
            uid: string;
            name: string;
        } | null;
    }>;
    deleteAgent(id: string): Promise<{
        ok: boolean;
    }>;
    statement(id: string, q: ClearanceQueryDto): Promise<{
        agent: {
            uid: string;
            name: string;
            phone: string | null;
            note: string | null;
            hidden: boolean;
            supplier: {
                uid: string;
                name: string;
            } | null;
        };
        opening: number;
        rows: {
            balance: number;
            category: {
                uid: string;
                name: string;
            } | null;
            manifest: {
                uid: string;
                no: string;
                date: Date;
                clientName: string;
                vehicleNo: string | null;
                vehicleLabel: string | null;
                trailerNo: string | null;
            } | null;
            party: {
                uid: string;
                name: string;
                role: import(".prisma/client").$Enums.PartyRole;
            } | null;
            treasury: {
                uid: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            } | null;
            clearanceAgent: {
                uid: string;
                name: string;
            } | null;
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
        }[];
        totals: {
            expenses: number;
            paid: number;
        };
        closing: number;
    }>;
    list(q: ClearanceQueryDto): Promise<{
        movements: ({
            category: {
                uid: string;
                name: string;
            } | null;
            manifest: {
                uid: string;
                no: string;
                date: Date;
                clientName: string;
                vehicleNo: string | null;
                vehicleLabel: string | null;
                trailerNo: string | null;
            } | null;
            party: {
                uid: string;
                name: string;
                role: import(".prisma/client").$Enums.PartyRole;
            } | null;
            treasury: {
                uid: string;
                name: string;
                currency: import(".prisma/client").$Enums.Currency;
            } | null;
            clearanceAgent: {
                uid: string;
                name: string;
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
        })[];
        agents: {
            uid: string;
            name: string;
            phone: string | null;
            note: string | null;
            hidden: boolean;
            supplier: {
                uid: string;
                name: string;
            } | null;
            expenses: number;
            paid: number;
            due: number;
        }[];
    }>;
    addExpense(dto: AddClearanceExpenseDto, user: any): Promise<{
        category: {
            uid: string;
            name: string;
        } | null;
        manifest: {
            uid: string;
            no: string;
            date: Date;
            clientName: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
        } | null;
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        treasury: {
            uid: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
        } | null;
        clearanceAgent: {
            uid: string;
            name: string;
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
    }>;
    addCashExpense(dto: AddCashClearanceDto, user: any): Promise<{
        category: {
            uid: string;
            name: string;
        } | null;
        manifest: {
            uid: string;
            no: string;
            date: Date;
            clientName: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
        } | null;
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        treasury: {
            uid: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
        } | null;
        clearanceAgent: {
            uid: string;
            name: string;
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
    }>;
    pay(dto: PayClearanceAgentDto, user: any): Promise<{
        category: {
            uid: string;
            name: string;
        } | null;
        manifest: {
            uid: string;
            no: string;
            date: Date;
            clientName: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
        } | null;
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        treasury: {
            uid: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
        } | null;
        clearanceAgent: {
            uid: string;
            name: string;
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
    }>;
    update(id: string, dto: UpdateClearanceMovementDto): Promise<{
        category: {
            uid: string;
            name: string;
        } | null;
        manifest: {
            uid: string;
            no: string;
            date: Date;
            clientName: string;
            vehicleNo: string | null;
            vehicleLabel: string | null;
            trailerNo: string | null;
        } | null;
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        treasury: {
            uid: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
        } | null;
        clearanceAgent: {
            uid: string;
            name: string;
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
    }>;
    remove(id: string): Promise<{
        ok: boolean;
    }>;
}
