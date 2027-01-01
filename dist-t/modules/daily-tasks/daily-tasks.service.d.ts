import { PrismaService } from '../../prisma/prisma.service';
import { BalancesService } from '../balances/balances.service';
interface Viewer {
    admin?: boolean;
    isPrimary?: boolean;
    views?: string[];
    ledgerPartyIds?: string[];
}
export declare class DailyTasksService {
    private prisma;
    private balances;
    constructor(prisma: PrismaService, balances: BalancesService);
    list(user: Viewer): Promise<{
        manifests: {
            id: string;
            no: string;
            date: Date;
            clientName: string;
            vehicle: string | null;
        }[] | undefined;
        pendingInvoices: {
            id: string;
            no: string;
            date: Date;
            partyName: string;
        }[] | undefined;
        approvals: ({
            type: "invoice-edit";
            id: string;
            createdAt: Date;
            by: string | null;
            title: string;
            detail: string;
        } | {
            type: "delete";
            id: string;
            createdAt: Date;
            by: string | null;
            title: string;
            entity: string;
            detail: string | null;
        } | {
            type: "settlement-item";
            id: string;
            createdAt: Date;
            by: string;
            partnerId: string;
            title: string;
            detail: string | null;
        } | {
            type: "settlement-vehicle";
            id: string;
            createdAt: Date;
            by: string;
            partnerId: string;
            title: string;
            detail: string;
        })[] | undefined;
        lateClients: {
            id: string;
            name: string;
            currency: "EGP" | "USD";
            balance: number;
            lastCollection: Date | null;
            days: number | null;
        }[] | undefined;
        lateAfterDays: number;
    }>;
    private manifestsWithoutFreight;
    private pendingInvoices;
    private approvals;
    private lateClients;
}
export {};
