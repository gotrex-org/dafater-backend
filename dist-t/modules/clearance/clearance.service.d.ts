import { PrismaService } from '../../prisma/prisma.service';
import { AddCashClearanceDto, AddClearanceExpenseDto, ClearanceAgentDto, ClearanceQueryDto, PayClearanceAgentDto, UpdateClearanceAgentDto, UpdateClearanceMovementDto } from './dto/clearance.dto';
import { ClearanceRepository } from './clearance.repository';
export declare class ClearanceService {
    private repo;
    private prisma;
    constructor(repo: ClearanceRepository, prisma: PrismaService);
    agents(includeArchived?: boolean): Promise<{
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
    updateAgent(uid: string, dto: UpdateClearanceAgentDto): Promise<{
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
    archiveAgent(uid: string, archived: boolean): Promise<{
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
    deleteAgent(uid: string): Promise<{
        ok: boolean;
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
    statement(uid: string, q: ClearanceQueryDto): Promise<{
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
    addExpense(dto: AddClearanceExpenseDto, userIntId?: number): Promise<{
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
    addCashExpense(dto: AddCashClearanceDto, userIntId?: number): Promise<{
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
    pay(dto: PayClearanceAgentDto, userIntId?: number): Promise<{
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
    updateMovement(uid: string, dto: UpdateClearanceMovementDto): Promise<{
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
    remove(uid: string): Promise<{
        ok: boolean;
    }>;
    private expenseParts;
    private expenseRow;
    private ledgerOf;
    private viaAgent;
    private resolveSupplier;
    private requireEgpSupplier;
    private pinAgentOnManifest;
    private requireOurManifest;
    private rateFor;
    private toLedger;
    private fromLedger;
    private assertClearanceType;
    private requireTreasury;
    private requireAgent;
    private resolveCategory;
}
