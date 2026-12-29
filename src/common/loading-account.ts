import { Prisma, PrismaClient } from '@prisma/client';

/**
 * حساب «العمالة» — حساب واحد (Party بدور LOADING) يتعمل تلقائي أول مرة: تحميل وشفتنة العربيات.
 *   تحميل عربية على الحساب = حركة «مصروف شحن» (shipKind LOADING) مربوطة بالعربية، بدون خزنة:
 *     له (credit) + expAmt، فتدخل تكاليف العربية وربح الشحن ساعة تسجيلها.
 *   السداد = «سداد تحميل» من خزنة بالجنيه: عليه (debit) + خروج نقدية، ومش مصروف تاني.
 * الرصيد (له) = التحميل − المسدّد، وهو نفس رصيده في ميزان المراجعة.
 */
export const LOADING_ACCOUNT_NAME = 'العمالة';
export const LOADING_PAY_TYPE = 'سداد عمالة';

type Db = PrismaClient | Prisma.TransactionClient;

export async function loadingAccount(db: Db): Promise<{ id: number; uid: string; name: string; opening: number }> {
  const select = { id: true, uid: true, name: true, opening: true } as const;
  const found = await db.party.findFirst({ where: { role: 'LOADING' }, orderBy: { id: 'asc' }, select });
  if (found) return found;
  return db.party.create({ data: { name: LOADING_ACCOUNT_NAME, role: 'LOADING' }, select });
}
