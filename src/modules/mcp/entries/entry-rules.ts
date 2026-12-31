import { createHash } from 'crypto';
import { EntryType, PostEntryDto } from '../../transactions/dto/transactions.dto';

/** جهات صرف وتوريد النقدية المتاحة من Claude. الباقي له توزيع أو قواعد في شاشته. */
export const CASH_TARGETS = ['client', 'supplier', 'warehouse', 'external', 'settlement', 'custody'] as const;
export type PreparedTarget = (typeof CASH_TARGETS)[number];

/** الدور الذي يجب أن يكون للحساب المختار، كما تفلتر شاشة الإدخال. */
export function roleFor(dto: PostEntryDto): 'CLIENT' | 'SUPPLIER' | 'PERSON' | null {
  if (dto.type === EntryType.COLLECT) return 'CLIENT';
  if (dto.type === EntryType.PAY_SUPPLIER) return 'SUPPLIER';
  if (dto.type !== EntryType.CASH) return null;
  return dto.cashTarget === 'client' ? 'CLIENT' : dto.cashTarget === 'supplier' ? 'SUPPLIER' : dto.cashTarget === 'custody' ? 'PERSON' : null;
}

/** صلاحية الشاشة لكل نوع (EntryForm: ENTRY_TYPES). */
export const PERM: Partial<Record<EntryType, string>> = {
  [EntryType.COLLECT]: 'entry.collect',
  [EntryType.PAY_SUPPLIER]: 'entry.pay',
  [EntryType.CASH]: 'entry.expense',
  [EntryType.TRANSFER]: 'entry.transfer',
};

export function mayPost(type: EntryType, user: { admin: boolean; views: string[] }): boolean {
  const perm = PERM[type];
  return !!perm && (user.admin || (user.views.includes('entry') && user.views.includes(perm)));
}

/** نفس الحركة = نفس البصمة مهما كان ترتيب الحقول. */
export function entryHash(dto: PostEntryDto): string {
  const pairs = Object.entries(dto).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1));
  return createHash('sha256').update(JSON.stringify(pairs)).digest('hex');
}

export type EntryState = 'pending' | 'posting' | 'posted' | 'cancelled' | 'expired';
export function stateOf(e: { status: string; expiresAt: Date }, now = new Date()): EntryState {
  if (e.status === 'PENDING') return e.expiresAt <= now ? 'expired' : 'pending';
  return e.status.toLowerCase() as EntryState;
}
