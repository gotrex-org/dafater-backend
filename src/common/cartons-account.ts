import { Prisma, PrismaClient } from '@prisma/client';

/**
 * «رصيد الكراتين» (الشفتنة) — حساب واحد (Party بدور CARTONS) يتعمل تلقائي أول مرة.
 *   تسجيل رصيد («رصيد كراتين») = عليه (debit): من خزنة بالجنيه، أو عميل/مورد دفع لمورد الكراتين
 *     مباشرة (له على حسابه، بدون خزنة). مش مصروف وقت التسجيل.
 *   شفتنة على عربية = له (credit) + expAmt، فتتخصم من الرصيد وتدخل تكاليف العربية (common/manifest-costs).
 * الرصيد المتاح = المسجّل − المستخدم، ويجوز أن يكون بالسالب.
 */
export const CARTONS_ACCOUNT_NAME = 'رصيد الكراتين';
export const CARTONS_TOPUP_TYPE = 'رصيد كراتين';
export const DEFAULT_CARTON_PRICE = 15;
export const DEFAULT_SHIFT_LABOR = 5;

type Db = PrismaClient | Prisma.TransactionClient;

/** بند شفتنة أو كراتين (بند شحن على الفاتورة أو بند مصروف). */
export const isCartonName = (name: string | null | undefined) => /شفتن[ةه]|كراتين/.test(name ?? '');

export async function cartonsAccount(db: Db): Promise<{ id: number; uid: string; name: string; opening: number }> {
  const select = { id: true, uid: true, name: true, opening: true } as const;
  const found = await db.party.findFirst({ where: { role: 'CARTONS' }, orderBy: { id: 'asc' }, select });
  if (found) return found;
  return db.party.create({ data: { name: CARTONS_ACCOUNT_NAME, role: 'CARTONS' }, select });
}
