import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { paginate, pageParams, buildPage } from '../../common/pagination';
import { TreasuryDto } from './dto/treasury.dto';
import { localDayOf } from '../../common/local-day';
import { numberForms, searchMatcher } from '../../common/text-search';

const ACTIVITY_AR: Record<string, string> = { TRADE: 'تجارة', SHIPPING: 'شحن', SHARED: 'مشترك' };

@Injectable()
export class TreasuryRepository {
  constructor(private prisma: PrismaService) {}

  findAll(q: PaginationQueryDto, allowedUids?: string[]) {
    return paginate(this.prisma.treasuryAccount, q, {
      ...(allowedUids ? { where: { uid: { in: allowedUids } } } : {}),
      orderBy: { name: 'asc' },
    });
  }

  findByUid(uid: string) {
    return this.prisma.treasuryAccount.findUnique({ where: { uid }, select: { id: true } });
  }

  // كل الخزائن بالاسم فقط (من غير رصيد ولا تقييد) — لاختيار وجهة التحويل لأي خزينة.
  allNames() {
    return this.prisma.treasuryAccount.findMany({ select: { uid: true, name: true, currency: true }, orderBy: { name: 'asc' } });
  }

  async movements(q: PaginationQueryDto, allowedUids?: string[]) {
    const cashCondition = {
      OR: [
        { cashIn: { gt: 0 } }, { cashOut: { gt: 0 } },
        { cashIn2: { gt: 0 } }, { cashOut2: { gt: 0 } },
      ],
    };

    // A running balance only makes sense walked against ONE account's full history at a
    // time (mirrors the party ledger's own-balance-column pattern) — oldest-first to
    // accumulate correctly, then reverse for display. When filtered to a single treasury we
    // show every row touching it (both legs); when showing all treasuries merged we only
    // emit each row once, on its primary (`treasuryId`) side, to avoid double-listing
    // transfers that also appear in the other side's account history.
    if (q.treasuryId) {
      if (allowedUids && !allowedUids.includes(q.treasuryId)) {
        throw new ForbiddenException('غير مصرح لك بالاطلاع على هذه الخزينة');
      }
      const acc = await this.prisma.treasuryAccount.findUnique({ where: { uid: q.treasuryId } });
      const { all, page, pageSize, skip, take } = pageParams(q);
      if (!acc) return buildPage([], 0, page, pageSize);

      // الفلتر بعد حساب الرصيد، فرصيد كل سطر يفضل رصيده الحقيقي
      const withBalance = this.applyFilters((await this.accountMovements(acc, cashCondition, false)).reverse(), q);
      const data = all ? withBalance : withBalance.slice(skip, skip + take);
      return buildPage(data, withBalance.length, page, pageSize);
    }

    const accounts = await this.prisma.treasuryAccount.findMany();
    const perAccount = await Promise.all(accounts.map((acc) => this.accountMovements(acc, cashCondition, true)));
    let merged = perAccount.flat();

    if (allowedUids) {
      const allowedIds = new Set(accounts.filter((a) => allowedUids.includes(a.uid)).map((a) => a.id));
      merged = merged.filter((r) => allowedIds.has(r.treasuryId) || (r.treasuryId2 != null && allowedIds.has(r.treasuryId2)));
    }

    merged = this.applyFilters(merged, q);

    // بترتيب الإدخال (الأحدث فوق) مش بتاريخ الحركة: حركة اتسجلت النهارده بتاريخ قديم
    // تظهر آخر معاملة، وتاريخها الأصلي ظاهر في عمود التاريخ.
    merged.sort((a, b) => {
      const d = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return d !== 0 ? d : b.id - a.id;
    });

    const { all, page, pageSize, skip, take } = pageParams(q);
    const data = all ? merged : merged.slice(skip, skip + take);
    return buildPage(data, merged.length, page, pageSize);
  }

  /**
   * فلتر الحركات: من/إلى على تاريخ الحركة (يوم القاهرة)، والبحث الحر على كل اللي
   * ظاهر في السطر — النوع والبيان والطرف والخزنة والبند والمستخدم والمبالغ والرصيد
   * والتاريخ ورقم الفاتورة/الصفقة.
   */
  private applyFilters(rows: any[], q: PaginationQueryDto) {
    const match = searchMatcher(q.search);
    if (!match && !q.from && !q.to) return rows;
    return rows.filter((t) => {
      const day = localDayOf(new Date(t.date));
      if (q.from && day < q.from) return false;
      if (q.to && day > q.to) return false;
      if (!match) return true;
      return match([
        t.type, t.note, t.party?.name, t.treasury?.name, t.treasury2?.name, t.category?.name,
        t.createdBy?.name, ACTIVITY_AR[t.activity], day, t.uid, t.invoice?.uid, t.deal?.uid,
        ...numberForms(t.cashIn), ...numberForms(t.cashOut), ...numberForms(t.cashIn2),
        ...numberForms(t.cashOut2), ...numberForms(t.balance),
      ]);
    });
  }

  // Full running-balance history for one account, oldest→newest. `primaryOnly` restricts
  // emitted rows to this account's `treasuryId` side (used when merging multiple accounts'
  // histories into one feed, so a transfer isn't listed twice) — `running` still folds in
  // both legs regardless, so the account's own balance stays correct either way.
  private async accountMovements(acc: { id: number; opening: number }, cashCondition: any, primaryOnly: boolean) {
    const txns = await this.prisma.transaction.findMany({
      where: { AND: [cashCondition, { OR: [{ treasuryId: acc.id }, { treasuryId2: acc.id }] }] },
      // ترتيب الإدخال — والرصيد التراكمي ماشي بنفس الترتيب، فكل سطر رصيده بعد ما اتسجل.
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      // invoice/deal uids let the frontend deep-link a movement back to its source
      // document (the UidSerializer maps invoiceId/dealId → the related uid only when
      // the relation is included here).
      include: { treasury: true, treasury2: true, party: true, category: true, invoice: { select: { uid: true } }, deal: { select: { uid: true } }, createdBy: { select: { name: true } } },
    });

    let running = acc.opening || 0;
    const rows: any[] = [];
    for (const t of txns) {
      if (t.treasuryId === acc.id) running += (t.cashIn || 0) - (t.cashOut || 0);
      if (t.treasuryId2 === acc.id) running += (t.cashIn2 || 0) - (t.cashOut2 || 0);
      if (!primaryOnly || t.treasuryId === acc.id) rows.push({ ...t, balance: running });
    }
    return rows;
  }

  async expensesByCategory() {
    const grouped = await this.prisma.transaction.groupBy({
      by: ['categoryId'],
      where: { OR: [{ type: 'مصروف' }, { type: 'عمولة' }] },
      _sum: { cashOut: true, expAmt: true },
    });
    const cats = await this.prisma.expenseCategory.findMany();
    const byId = new Map(cats.map((c) => [c.id, c]));
    return grouped.map((g) => {
      const cat = g.categoryId == null ? undefined : byId.get(g.categoryId);
      return {
        categoryId: cat?.uid ?? null,
        category: cat?.name ?? 'غير محدد',
        total: (g._sum.cashOut || 0) + (g._sum.expAmt || 0),
      };
    });
  }

  create(dto: TreasuryDto) {
    return this.prisma.treasuryAccount.create({ data: dto });
  }

  async update(id: string, dto: TreasuryDto) {
    // كل حركات الخزنة مسجّلة بعملتها: تغيير العملة بعد أول حركة يقلب معنى كل المبالغ.
    if ((dto as any).currency) {
      const cur = await this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: id }, select: { id: true, currency: true } });
      if (cur.currency !== (dto as any).currency && (await this.countRelatedTransactions(cur.id)) > 0) {
        throw new BadRequestException('لا يمكن تغيير عملة خزنة عليها حركات. أنشئ خزنة جديدة بالعملة المطلوبة');
      }
    }
    return this.prisma.treasuryAccount.update({ where: { uid: id }, data: dto });
  }

  countRelatedTransactions(id: number) {
    return this.prisma.transaction.count({ where: { OR: [{ treasuryId: id }, { treasuryId2: id }] } });
  }

  removeCascade(id: number) {
    // Transaction.treasury(2) is onDelete: Cascade — deleting the account cascades
    // its transactions automatically. Invoices/deals/dollar-agent-tx referencing it
    // are onDelete: SetNull, so they survive with just the treasury link cleared.
    return this.prisma.treasuryAccount.delete({ where: { id } });
  }
}
