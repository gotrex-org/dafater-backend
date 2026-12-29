import type { Prisma } from '@prisma/client';
import type { CashRow, Names, RawEvent } from './treasury-changes';

export type EventNames = Names & { user: (id: number) => string | undefined };

/** أسماء الأطراف والبنود والخزن والمستخدمين الواردة في الأحداث. */
export async function lookupNames(db: Prisma.TransactionClient, events: RawEvent[]): Promise<EventNames> {
  const rows = events.flatMap((e) => [e.before, e.after]).filter((r): r is CashRow => !!r);
  const ids = (f: (r: CashRow) => (number | null)[]) => [...new Set(rows.flatMap(f).filter((x): x is number => !!x))];
  const select = { id: true, name: true } as const;
  const [party, category, treasury, user] = await Promise.all([
    db.party.findMany({ where: { id: { in: ids((r) => [r.partyId]) } }, select }),
    db.expenseCategory.findMany({ where: { id: { in: ids((r) => [r.categoryId]) } }, select }),
    db.treasuryAccount.findMany({ where: { id: { in: ids((r) => [r.treasuryId, r.treasuryId2]) } }, select }),
    db.user.findMany({ where: { id: { in: ids((r) => [r.createdById]) } }, select }),
  ]);
  const lookup = (list: { id: number; name: string }[]) => {
    const m = new Map(list.map((x) => [x.id, x.name]));
    return (id: number) => m.get(id);
  };
  return { party: lookup(party), category: lookup(category), treasury: lookup(treasury), user: lookup(user) };
}

/** بدون طلب معروف: الاسم فقط لو كل التغييرات إضافات سجلها نفس المستخدم. */
export function creatorOf(changes: { before?: CashRow; after?: CashRow }[], names: EventNames): string | undefined {
  const ids = changes.map((c) => (c.before ? null : c.after!.createdById));
  const [first] = ids;
  return first && ids.every((i) => i === first) ? names.user(first) : undefined;
}
