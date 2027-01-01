"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const throttler_1 = require("@nestjs/throttler");
const env_validation_1 = require("./config/env.validation");
const prisma_module_1 = require("./prisma/prisma.module");
const balances_module_1 = require("./modules/balances/balances.module");
const auth_module_1 = require("./auth/auth.module");
const jwt_auth_guard_1 = require("./auth/guards/jwt-auth.guard");
const permissions_guard_1 = require("./auth/guards/permissions.guard");
const users_module_1 = require("./modules/users/users.module");
const parties_module_1 = require("./modules/parties/parties.module");
const products_module_1 = require("./modules/products/products.module");
const warehouses_module_1 = require("./modules/warehouses/warehouses.module");
const expense_categories_module_1 = require("./modules/expense-categories/expense-categories.module");
const treasury_module_1 = require("./modules/treasury/treasury.module");
const invoices_module_1 = require("./modules/invoices/invoices.module");
const transactions_module_1 = require("./modules/transactions/transactions.module");
const deals_module_1 = require("./modules/deals/deals.module");
const adjustments_module_1 = require("./modules/adjustments/adjustments.module");
const requests_module_1 = require("./modules/requests/requests.module");
const manifests_module_1 = require("./modules/manifests/manifests.module");
const orders_module_1 = require("./modules/orders/orders.module");
const config_module_1 = require("./modules/config/config.module");
const dashboard_module_1 = require("./modules/dashboard/dashboard.module");
const audit_module_1 = require("./modules/audit/audit.module");
const delete_requests_module_1 = require("./modules/delete-requests/delete-requests.module");
const forex_module_1 = require("./modules/forex/forex.module");
const loans_module_1 = require("./modules/loans/loans.module");
const driver_trips_module_1 = require("./modules/driver-trips/driver-trips.module");
const drivers_module_1 = require("./modules/drivers/drivers.module");
const returns_module_1 = require("./modules/returns/returns.module");
const reminders_module_1 = require("./modules/reminders/reminders.module");
const reports_module_1 = require("./modules/reports/reports.module");
const finance_module_1 = require("./modules/finance/finance.module");
const discounts_module_1 = require("./modules/discounts/discounts.module");
const warehouse_expenses_module_1 = require("./modules/warehouse-expenses/warehouse-expenses.module");
const clearance_module_1 = require("./modules/clearance/clearance.module");
const contractors_module_1 = require("./modules/contractors/contractors.module");
const assistant_module_1 = require("./modules/assistant/assistant.module");
const settlement_module_1 = require("./modules/settlement/settlement.module");
const charge_types_module_1 = require("./modules/charge-types/charge-types.module");
const push_module_1 = require("./modules/push/push.module");
const daily_tasks_module_1 = require("./modules/daily-tasks/daily-tasks.module");
const treasury_closings_module_1 = require("./modules/treasury-closings/treasury-closings.module");
const mcp_module_1 = require("./modules/mcp/mcp.module");
const whatsapp_module_1 = require("./modules/whatsapp/whatsapp.module");
const wa_groups_module_1 = require("./modules/wa-groups/wa-groups.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [
            config_1.ConfigModule.forRoot({ isGlobal: true, validate: env_validation_1.validateEnv }),
            throttler_1.ThrottlerModule.forRoot([
                {
                    name: 'default',
                    ttl: Number(process.env.THROTTLE_TTL) || 60_000,
                    limit: Number(process.env.THROTTLE_LIMIT) || 120,
                },
            ]),
            prisma_module_1.PrismaModule,
            balances_module_1.BalancesModule,
            auth_module_1.AuthModule,
            users_module_1.UsersModule,
            parties_module_1.PartiesModule,
            products_module_1.ProductsModule,
            warehouses_module_1.WarehousesModule,
            expense_categories_module_1.ExpenseCategoriesModule,
            treasury_module_1.TreasuryModule,
            invoices_module_1.InvoicesModule,
            transactions_module_1.TransactionsModule,
            deals_module_1.DealsModule,
            adjustments_module_1.AdjustmentsModule,
            requests_module_1.RequestsModule,
            manifests_module_1.ManifestsModule,
            orders_module_1.OrdersModule,
            config_module_1.AppConfigModule,
            dashboard_module_1.DashboardModule,
            audit_module_1.AuditModule,
            delete_requests_module_1.DeleteRequestsModule,
            forex_module_1.ForexModule,
            loans_module_1.LoansModule,
            driver_trips_module_1.DriverTripsModule,
            drivers_module_1.DriversModule,
            returns_module_1.ReturnsModule,
            reminders_module_1.RemindersModule,
            reports_module_1.ReportsModule,
            finance_module_1.FinanceModule,
            discounts_module_1.DiscountsModule,
            warehouse_expenses_module_1.WarehouseExpensesModule,
            clearance_module_1.ClearanceModule,
            contractors_module_1.ContractorsModule,
            assistant_module_1.AssistantModule,
            settlement_module_1.SettlementModule,
            charge_types_module_1.ChargeTypesModule,
            push_module_1.PushModule,
            treasury_closings_module_1.TreasuryClosingsModule,
            daily_tasks_module_1.DailyTasksModule,
            whatsapp_module_1.WhatsAppModule,
            wa_groups_module_1.WaGroupsModule,
            mcp_module_1.McpModule,
        ],
        providers: [
            { provide: core_1.APP_GUARD, useClass: throttler_1.ThrottlerGuard },
            { provide: core_1.APP_GUARD, useClass: jwt_auth_guard_1.JwtAuthGuard },
            { provide: core_1.APP_GUARD, useClass: permissions_guard_1.PermissionsGuard },
        ],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map