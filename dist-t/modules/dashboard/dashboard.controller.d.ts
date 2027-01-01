import { DashboardService } from './dashboard.service';
export declare class DashboardController {
    private service;
    constructor(service: DashboardService);
    stats(): Promise<{
        receivable: number;
        payable: number;
        cashByCurrency: Record<string, number>;
        inventoryValue: number;
        treasury: {
            balance: number;
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
            currency: import(".prisma/client").$Enums.Currency;
            opening: number;
        }[];
        warehouses: {
            id: string;
            name: string;
            value: number;
        }[];
        topBalances: {
            id: string;
            name: string;
            role: string;
            balance: number;
        }[];
        counts: {
            clients: number;
            suppliers: number;
            products: number;
            invoices: number;
        };
    }>;
}
