import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { localDayOf } from '../../../common/local-day';
import { isCartonName } from '../../../common/cartons-account';
import { PrismaService } from '../../../prisma/prisma.service';
import { EntryType } from '../../transactions/dto/transactions.dto';
import { CASH_TARGETS, PERM } from '../entries/entry-rules';
import { EntriesService } from '../entries/entries.service';
import { McpTool, day, id, tool } from './tool';

const RULE = 'لا تسجّل شيئاً: تجهّز الحركة وترجع رابط تأكيد يفتحه المستخدم في دفاتر. أعطه الرابط والملخص، ولا تقل إن الحركة سُجّلت. لو كان الاسم متشابهاً أو ناقصاً اسأل المستخدم أولاً.';
const amount = z.number().positive().max(1e12);
const common = {
  date: day.optional().describe('تاريخ الحركة، والافتراضي اليوم'),
  note: z.string().max(500).optional().describe('بيان الحركة كما قاله المستخدم'),
};

@Injectable()
export class EntryTools {
  constructor(private entries: EntriesService, private prisma: PrismaService) {}

  tools(): McpTool[] {
    const views = ['entry'];
    const date = (d?: string) => d ?? localDayOf(new Date());
    return [
      tool({
        name: 'get_entry_options', title: 'خيارات تسجيل الحركات', views,
        description: 'المخازن وبنود المصاريف وأسماء كل الخزن (للخزنة المستلمة في التحويل)، بمعرّفاتها. استخدمها قبل تجهيز حركة على مخزن أو بند.',
        input: {},
        run: async () => {
          const [warehouses, categories, treasuries] = await Promise.all([
            this.prisma.warehouse.findMany({ select: { uid: true, name: true }, orderBy: { name: 'asc' } }),
            this.prisma.expenseCategory.findMany({ where: { hidden: false }, select: { uid: true, name: true, group: true }, orderBy: { name: 'asc' } }),
            this.prisma.treasuryAccount.findMany({ select: { uid: true, name: true, currency: true }, orderBy: { name: 'asc' } }),
          ]);
          const cats = (g: string) => categories.filter((c) => c.group === g && !isCartonName(c.name)).map((c) => ({ id: c.uid, name: c.name }));
          return {
            warehouses: warehouses.map((w) => ({ id: w.uid, name: w.name })),
            warehouseCategories: cats('WAREHOUSE'), externalCategories: cats('EXTERNAL'),
            transferDestinations: treasuries.map((t) => ({ id: t.uid, name: t.name, currency: t.currency })),
          };
        },
      }),
      tool({
        name: 'prepare_collection', title: 'تجهيز تحصيل من عميل', views, also: PERM[EntryType.COLLECT], prepares: true,
        description: `تحصيل مبلغ من عميل إلى خزنة. المبلغ بعملة حساب العميل. ${RULE}`,
        input: { accountId: id('العميل'), treasuryId: id('الخزنة'), amount, ...common },
        run: (a, user) => this.entries.prepare({
          type: EntryType.COLLECT, date: date(a.date), amount: a.amount, partyId: a.accountId, treasuryId: a.treasuryId, note: a.note,
        }, user),
      }),
      tool({
        name: 'prepare_supplier_payment', title: 'تجهيز دفع لمورد', views, also: PERM[EntryType.PAY_SUPPLIER], prepares: true,
        description: `دفع مبلغ لمورد من خزنة. المبلغ بعملة حساب المورد. ${RULE}`,
        input: { accountId: id('المورد'), treasuryId: id('الخزنة'), amount, ...common },
        run: (a, user) => this.entries.prepare({
          type: EntryType.PAY_SUPPLIER, date: date(a.date), amount: a.amount, partyId: a.accountId, treasuryId: a.treasuryId, note: a.note,
        }, user),
      }),
      tool({
        name: 'prepare_cash_entry', title: 'تجهيز صرف أو توريد نقدية', views, also: PERM[EntryType.CASH], prepares: true,
        description: `صرف (out: خروج من الخزنة) أو توريد (in: دخول إليها). الجهات: client عميل، supplier مورد، custody عهدة لشخص موجود (الثلاثة تحتاج accountId)، warehouse مصروف مخزن (يحتاج warehouseId)، external مصروف خارجي (يحتاج categoryId)، settlement تسوية نقدية. البضاعة والشحن والتحميل والكراتين وتسوية الحساب من شاشات دفاتر فقط. ${RULE}`,
        input: {
          direction: z.enum(['out', 'in']), target: z.enum(CASH_TARGETS), treasuryId: id('الخزنة'), amount,
          accountId: id('الحساب').optional(), warehouseId: id('المخزن').optional(), categoryId: id('بند المصروف').optional(), ...common,
        },
        run: (a, user) => {
          const onAccount = ['client', 'supplier', 'custody'].includes(a.target);
          const onCategory = ['warehouse', 'external'].includes(a.target);
          return this.entries.prepare({
            type: EntryType.CASH, date: date(a.date), amount: a.amount, cashDir: a.direction, cashTarget: a.target,
            treasuryId: a.treasuryId, note: a.note,
            partyId: onAccount ? a.accountId : undefined,
            warehouseId: a.target === 'warehouse' ? a.warehouseId : undefined,
            categoryId: onCategory ? a.categoryId : undefined,
          }, user);
        },
      }),
      tool({
        name: 'prepare_treasury_transfer', title: 'تجهيز تحويل بين الخزن', views, also: PERM[EntryType.TRANSFER], prepares: true,
        description: `تحويل من خزنة إلى خزنة. المبلغ بعملة الخزنة المحوّل منها، واختلاف العملة بسعر الوكيل في تاريخ الحركة. ${RULE}`,
        input: { fromTreasuryId: id('الخزنة المحوّل منها'), toTreasuryId: id('الخزنة المستلمة'), amount, ...common },
        run: (a, user) => this.entries.prepare({
          type: EntryType.TRANSFER, date: date(a.date), amount: a.amount, treasuryId: a.fromTreasuryId, treasuryId2: a.toTreasuryId, note: a.note,
        }, user),
      }),
      tool({
        name: 'get_prepared_entry', title: 'حالة حركة مجهّزة', views,
        description: 'هل أكد المستخدم الحركة المجهّزة؟ pending بانتظار التأكيد، posted سُجّلت، cancelled أُلغيت، expired انتهت مهلتها، posting نتيجتها غير معروفة وتُراجع حركة الخزنة.',
        input: { entryId: id('الحركة المجهّزة') },
        run: (a, user) => this.entries.view(a.entryId, user),
      }),
    ];
  }
}
