import { Injectable } from '@nestjs/common';
import { BalancesService } from '../balances/balances.service';
import { DashboardRepository } from './dashboard.repository';

@Injectable()
export class DashboardService {
  constructor(
    private repo: DashboardRepository,
    private balances: BalancesService,
  ) {}

  async stats() {
    const parties = await this.repo.findAllParties();
    const balById = await this.balances.allPartyBalances();
    // أرصدة الأطراف الدولارية بالدولار — نحوّلها للمصري بمتوسط سعر الصرف المرجّح قبل الجمع،
    // وإلا إجمالي "له/عليه" بيخلط دولار بجنيه ويطلع غلط.
    const rateById = await this.balances.avgExchangeRateByParty();

    let receivable = 0;
    let payable = 0;
    const top: { id: string; name: string; role: string; balance: number }[] = [];
    for (const p of parties) {
      const rawBal = balById[p.id] ?? p.opening;
      const rate = rateById[p.id] || 0;
      const bal = (p as any).currency === 'USD' && rate > 0 ? rawBal * rate : rawBal;
      if (p.role === 'CLIENT' && bal > 0) receivable += bal;
      if (p.role === 'SUPPLIER' && bal < 0) payable += -bal;
      top.push({ id: p.uid, name: p.name, role: p.role, balance: bal });
    }
    top.sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));

    const treasury = await this.balances.allTreasuryBalances();
    const cashByCurrency = treasury.reduce(
      (acc, t) => {
        acc[t.currency] = (acc[t.currency] || 0) + t.balance;
        return acc;
      },
      {} as Record<string, number>,
    );

    const warehouses = await this.repo.findAllWarehouses();
    // كل المخازن في حسبة واحدة (التكلفة لكل صنف مرة واحدة مش مرة لكل مخزن)
    const values = await this.balances.warehouseValues();
    const warehouseValues = warehouses.map((w) => ({ id: w.uid, name: w.name, value: values.get(w.id) ?? 0 }));
    const inventoryValue = warehouseValues.reduce((s, w) => s + w.value, 0);

    return {
      receivable,
      payable,
      cashByCurrency,
      inventoryValue,
      treasury,
      warehouses: warehouseValues,
      topBalances: top.slice(0, 10),
      counts: {
        clients: parties.filter((p) => p.role === 'CLIENT').length,
        suppliers: parties.filter((p) => p.role === 'SUPPLIER').length,
        products: await this.repo.countProducts(),
        invoices: await this.repo.countInvoices(),
      },
    };
  }
}
