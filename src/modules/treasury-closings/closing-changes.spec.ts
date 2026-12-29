import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { changesSince, totals } from './closing-changes';
import type { CashRow } from '../push/treasury-changes';

const CLOSED = new Date('2026-12-26T19:15:00Z'); // 9:15 م بتوقيت القاهرة
const row = (o: Partial<CashRow> = {}): CashRow => ({
  type: 'تحصيل', date: '2026-12-27', createdAt: '2026-12-27T08:00:00.000Z', partyId: 1, categoryId: null, createdById: 9,
  treasuryId: 5, treasuryId2: null, cashIn: 0, cashOut: 0, cashIn2: 0, cashOut2: 0, ...o,
});
let id = 0;
const ev = (before: CashRow | null, after: CashRow | null, txid = `x${id}`, groupId: number | null = null) =>
  ({ id: ++id, txid, groupId, actor: 'محمود', at: new Date('2026-12-27T09:00:00Z'), before, after });
const old = { createdAt: '2026-12-20T08:00:00.000Z', date: '2026-12-20' };

test('حركات جديدة: دخل وخرج', () => {
  const c = changesSince([ev(null, row({ cashIn: 50000 })), ev(null, row({ cashOut: 20000 }))], 5, CLOSED);
  assert.deepEqual(c.map((x) => x.kind), ['new', 'new']);
  assert.deepEqual(totals(c, 5), { cashIn: 50000, cashOut: 20000, oldEffect: 0 });
});

test('تعديل فاتورة قديمة (حذف وتسجيل من جديد) تغيير قديم واحد', () => {
  const c = changesSince([ev(row({ ...old, cashIn: 15000 }), null, 'a', 7), ev(null, row({ ...old, cashIn: 10000 }), 'b', 7)], 5, CLOSED);
  assert.deepEqual(c.map((x) => [x.kind, x.delta]), [['old', -5000]]);
  assert.deepEqual(totals(c, 5), { cashIn: 0, cashOut: 0, oldEffect: -5000 });
});

test('حذف حركة قديمة، وتسجيل حركة بتاريخ قديم', () => {
  const c = changesSince([ev(row({ ...old, cashOut: 300 }), null), ev(null, row({ date: '2026-12-25', cashIn: 700 }))], 5, CLOSED);
  assert.deepEqual(c.map((x) => [x.kind, x.delta]), [['old', 300], ['backdated', 700]]);
});

test('حركة في يوم التقفيل نفسه بعد التقفيل حركة عادية', () => {
  assert.equal(changesSince([ev(null, row({ date: '2026-12-26', cashIn: 10 }))], 5, CLOSED)[0].kind, 'new');
});

test('حركة جديدة عُدّلت ثم حُذفت لا تترك أثراً في الإجمالي', () => {
  const a = row({ cashIn: 50000 }), b = row({ cashIn: 40000 });
  const c = changesSince([ev(null, a, 'p'), ev(a, b, 'q'), ev(b, null, 'r')], 5, CLOSED);
  assert.ok(c.every((x) => x.kind === 'new'));
  assert.deepEqual(totals(c, 5), { cashIn: 0, cashOut: 0, oldEffect: 0 });
});

test('تحويل بين خزنتين يُحسب من جهة الخزنة نفسها', () => {
  const e = [ev(null, row({ treasuryId: 6, cashOut: 900, treasuryId2: 5, cashIn2: 900 }))];
  assert.deepEqual(totals(changesSince(e, 5, CLOSED), 5), { cashIn: 900, cashOut: 0, oldEffect: 0 });
  assert.deepEqual(totals(changesSince(e, 6, CLOSED), 6), { cashIn: 0, cashOut: 900, oldEffect: 0 });
});
