import { ReportsService } from './reports.service';
export declare class ReportsController {
    private service;
    constructor(service: ReportsService);
    accountBalances(asOf?: string): Promise<{
        asOf: string | null;
        accounts: {
            id: string;
            name: string;
            role: string;
            roles: string[];
            currency: "EGP" | "USD";
            balance: number;
            egp: number | null;
            unpricedUsd: number;
            rate: number;
            archived: boolean;
            linkedName: string | null;
            holders?: {
                id: string;
                name: string;
                egp: number | null;
                balance: number;
            }[] | undefined;
        }[];
        treasuries: {
            id: string;
            name: string;
            currency: import(".prisma/client").$Enums.Currency;
            balance: number;
            egp: number | null;
            rate: number;
        }[];
        agents: {
            id: string;
            name: string;
            balance: number;
        }[];
        inventory: {
            total: number;
            warehouses: {
                id: string;
                name: string;
                value: number;
                negativeItems: number;
            }[];
        };
        agentRate: number;
    }>;
    topProducts(from?: string, to?: string, limit?: string): Promise<{
        name: string;
        unit: string | null;
        qty: number;
        revenue: number;
        id: string;
    }[]>;
    topClients(from?: string, to?: string, limit?: string): Promise<{
        name: string;
        total: number;
        count: number;
        id: string;
    }[]>;
    topSuppliers(from?: string, to?: string, limit?: string): Promise<{
        name: string;
        total: number;
        count: number;
        id: string;
    }[]>;
    busiest(from?: string, to?: string): Promise<{
        months: {
            total: number;
            count: number;
            month: string;
        }[];
        weekdays: {
            total: number;
            count: number;
            day: string;
        }[];
        peakMonth: {
            total: number;
            count: number;
            month: string;
        };
        peakDay: {
            total: number;
            count: number;
            day: string;
        };
    }>;
    summary(from?: string, to?: string): Promise<{
        goodsCost: number;
        pendingNet: number;
        salesAwaitingPurchase: number;
        sales: number;
        purchases: number;
        salesCount: number;
        purchasesCount: number;
        salesReturns: number;
        purchaseReturns: number;
        addedCosts: number;
        landedPurchases: number;
        netSales: number;
        grossProfit: number;
        services: {
            collected: number;
            paid: number;
        };
    }>;
    shipping(from?: string, to?: string): Promise<{
        income: {
            charges: {
                name: string;
                total: number;
            }[];
            chargesTotal: number;
            truckDelay: number;
            truckWeightDiff: number;
        };
        incomeTotal: number;
        vehicleCosts: {
            rent: number;
            customs: number;
            loading: {
                name: string;
                total: number;
            }[];
            loadingTotal: number;
            driverExtras: number;
            invoiceFreight: number;
            purchaseCharges: {
                name: string;
                total: number;
            }[];
            purchaseChargesTotal: number;
        };
        vehicleCostsTotal: number;
        warehouseExpenses: {
            name: string;
            total: number;
        }[];
        warehouseTotal: number;
        trips: number;
        profit: number;
    }>;
    trade(from?: string, to?: string): Promise<{
        sales: number;
        salesDiscount: number;
        salesReturns: number;
        netSales: number;
        salesCount: number;
        cost: number;
        goodsExpenses: number;
        grossProfit: number;
        saleFreight: number;
        commissions: number;
        discountsEarned: number;
        discountsGiven: number;
        expenses: number;
        expensesByCategory: {
            name: string;
            total: number;
        }[];
        stockAdjustments: number;
        unpricedAdjustments: number;
        purchaseReturnsDiff: number;
        netProfit: number;
        purchases: number;
        dealsWithoutRate: number;
        salesAwaitingPurchase: number;
        products: {
            profit: number;
            name: string;
            unit: string | null;
            qty: number;
            sales: number;
            cost: number;
            id: string;
        }[];
        inventory: {
            total: number;
            warehouses: {
                id: string;
                name: string;
                value: number;
            }[];
        };
    }>;
    vehicles(from?: string, to?: string): Promise<{
        vehicles: {
            id: string;
            no: string;
            date: Date;
            clientName: string;
            vehicleNo: string | null;
            trailerNo: string | null;
            vehicleLabel: string | null;
            driverName: string | null;
            invoice: {
                id: string;
                no: string;
                kind: import(".prisma/client").$Enums.InvoiceKind;
                currency: import(".prisma/client").$Enums.Currency;
            } | null;
            deal: {
                id: string;
                no: string;
            } | null;
            revenue: number;
            rent: number;
            customs: number;
            loading: number;
            freight: number;
            costs: number;
            profit: number;
            unassigned: number;
        }[];
        totals: {
            revenue: number;
            rent: number;
            customs: number;
            loading: number;
            freight: number;
            costs: number;
            profit: number;
        };
    }>;
    inactiveClients(days?: string): Promise<{
        id: string;
        name: string;
        lastActivity: Date | null;
        daysSince: number | null;
    }[]>;
    profitLoss(from?: string, to?: string): Promise<{
        trade: {
            netSales: number;
            cost: number;
            grossProfit: number;
            sellingCosts: number;
            discounts: number;
            expenses: number;
            stockAdjustments: number;
            purchaseReturnsDiff: number;
            profit: number;
        };
        shipping: {
            income: number;
            vehicleCosts: number;
            expenses: number;
            profit: number;
        };
        settlement: number;
        partnerShares: number;
        accountAdjustments: number;
        netProfit: number;
        unpricedAdjustments: number;
        salesAwaitingPurchase: number;
        dealsWithoutRate: number;
    }>;
    warehouseExpenses(from?: string, to?: string): Promise<{
        total: number;
        warehouses: {
            id: string;
            name: string;
            total: number;
            categories: {
                name: string;
                total: number;
            }[];
        }[];
    }>;
    custodyBalances(): Promise<{
        total: number;
        holders: {
            id: string;
            name: string;
            balance: number;
        }[];
    }>;
    expensesByCategory(from?: string, to?: string): Promise<{
        total: number;
        groups: {
            key: "WAREHOUSE" | "EXTERNAL" | "GOODS";
            label: string;
            total: number;
            items: {
                name: string;
                total: number;
            }[];
        }[];
    }>;
    busiestFor(type: 'client' | 'supplier' | 'product', id: string, from?: string, to?: string): Promise<{
        months: {
            total: number;
            count: number;
            month: string;
        }[];
        peak: {
            total: number;
            count: number;
            month: string;
        };
    }>;
}
