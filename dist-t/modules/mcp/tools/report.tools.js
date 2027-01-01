"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportTools = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
const uid_serializer_interceptor_1 = require("../../../common/uid-serializer.interceptor");
const reports_service_1 = require("../../reports/reports.service");
const tool_1 = require("./tool");
const REPORTS = {
    summary: 'ملخص المبيعات والمشتريات',
    profit_loss: 'الأرباح والخسائر',
    trade: 'تقرير التجارة وربح الأصناف',
    shipping: 'تقرير الشحن',
    vehicles: 'ربح كل عربية',
    expenses: 'المصاريف بالبنود',
    warehouse_expenses: 'مصاريف المخزن',
    top_clients: 'أكثر العملاء شراءً',
    top_suppliers: 'أكثر الموردين توريداً',
    top_products: 'أكثر الأصناف بيعاً',
    account_balances: 'أرصدة الحسابات (حتى تاريخ to)',
    custody: 'العهد المفتوحة (بدون فترة)',
    inactive_clients: 'عملاء بلا تعامل منذ 45 يوماً (بدون فترة)',
};
let ReportTools = class ReportTools {
    constructor(reports) {
        this.reports = reports;
    }
    tools() {
        return [(0, tool_1.tool)({
                name: 'get_report', title: 'التقارير', primary: true,
                description: `تقرير من تقارير البرنامج، المبالغ بالجنيه ما لم يُذكر غير ذلك. الأنواع: ${Object.entries(REPORTS).map(([k, v]) => `${k} = ${v}`).join('، ')}.`,
                input: { report: zod_1.z.enum(Object.keys(REPORTS)), ...tool_1.period },
                run: async ({ report, from, to }) => ({
                    report: REPORTS[report], from: from ?? 'البداية', to: to ?? 'اليوم',
                    data: (0, tool_1.capLists)((0, uid_serializer_interceptor_1.present)(await this.load(report, from, to))),
                }),
            })];
    }
    load(report, from, to) {
        const r = this.reports;
        switch (report) {
            case 'summary': return r.summary(from, to);
            case 'profit_loss': return r.profitLoss(from, to);
            case 'trade': return r.tradeReport(from, to);
            case 'shipping': return r.shippingSummary(from, to);
            case 'vehicles': return r.vehicleProfits(from, to);
            case 'expenses': return r.expensesByCategory(from, to);
            case 'warehouse_expenses': return r.warehouseExpenses(from, to);
            case 'top_clients': return r.topParties(client_1.InvoiceKind.SALE, from, to);
            case 'top_suppliers': return r.topParties(client_1.InvoiceKind.PURCHASE, from, to);
            case 'top_products': return r.topProducts(from, to);
            case 'account_balances': return r.accountBalances(to);
            case 'custody': return r.custodyBalances();
            case 'inactive_clients': return r.inactiveClients();
        }
    }
};
exports.ReportTools = ReportTools;
exports.ReportTools = ReportTools = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [reports_service_1.ReportsService])
], ReportTools);
//# sourceMappingURL=report.tools.js.map