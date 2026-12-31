/** عميل متأخر: عليه رصيد ولم يسدد منذ هذا العدد من الأيام. */
export const LATE_AFTER_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ClientAccount {
  uid: string;
  name: string;
  currency: 'EGP' | 'USD';
  balance: number;
  /** آخر تحصيل. null = لم يسدد من قبل */
  lastCollection: Date | null;
  /** أول حركة على الحساب، بداية العد لمن لم يسدد من قبل. null = رصيد افتتاحي فقط */
  firstMovement: Date | null;
}

/** المتأخرون، الأقدم سداداً أولاً. */
export function lateClients(accounts: ClientAccount[], now = new Date()) {
  const limit = now.getTime() - LATE_AFTER_DAYS * DAY_MS;
  return accounts
    .filter((a) => a.balance > 0.009)
    .map((a) => ({ ...a, since: a.lastCollection ?? a.firstMovement }))
    .filter((a) => !a.since || a.since.getTime() < limit)
    .sort((a, b) => (a.since?.getTime() ?? 0) - (b.since?.getTime() ?? 0) || b.balance - a.balance)
    .map((a) => ({
      id: a.uid, name: a.name, currency: a.currency, balance: a.balance, lastCollection: a.lastCollection,
      days: a.since ? Math.floor((now.getTime() - a.since.getTime()) / DAY_MS) : null,
    }));
}
