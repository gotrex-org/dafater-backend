import { Injectable } from '@nestjs/common';
import { InvoiceKind } from '@prisma/client';
import { z } from 'zod';
import { present } from '../../../common/uid-serializer.interceptor';
import { ReportsService } from '../../reports/reports.service';
import { McpTool, capLists, period, tool } from './tool';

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
} as const;
type Report = keyof typeof REPORTS;

/** المكان الوحيد الذي تظهر فيه الأرباح، وللمالك وحده كما في شاشة التقارير. */
@Injectable()
export class ReportTools {
  constructor(private reports: ReportsService) {}

  tools(): McpTool[] {
    return [tool({
      name: 'get_report', title: 'التقارير', primary: true,
      description: `تقرير من تقارير البرنامج، المبالغ بالجنيه ما لم يُذكر غير ذلك. الأنواع: ${Object.entries(REPORTS).map(([k, v]) => `${k} = ${v}`).join('، ')}.`,
      input: { report: z.enum(Object.keys(REPORTS) as [Report, ...Report[]]), ...period },
      run: async ({ report, from, to }) => ({
        report: REPORTS[report], from: from ?? 'البداية', to: to ?? 'اليوم',
        data: capLists(present(await this.load(report, from, to))),
      }),
    })];
  }

  private load(report: Report, from?: string, to?: string): Promise<unknown> {
    const r = this.reports;
    switch (report) {
      case 'summary': return r.summary(from, to);
      case 'profit_loss': return r.profitLoss(from, to);
      case 'trade': return r.tradeReport(from, to);
      case 'shipping': return r.shippingSummary(from, to);
      case 'vehicles': return r.vehicleProfits(from, to);
      case 'expenses': return r.expensesByCategory(from, to);
      case 'warehouse_expenses': return r.warehouseExpenses(from, to);
      case 'top_clients': return r.topParties(InvoiceKind.SALE, from, to);
      case 'top_suppliers': return r.topParties(InvoiceKind.PURCHASE, from, to);
      case 'top_products': return r.topProducts(from, to);
      case 'account_balances': return r.accountBalances(to);
      case 'custody': return r.custodyBalances();
      case 'inactive_clients': return r.inactiveClients();
    }
  }
}
