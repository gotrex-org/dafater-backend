import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { composePartyMessages, PartyRow } from './party-changes';
import { readyGroups } from './event-groups';
import { RequestTracker } from './request-tracker';

const row = (o: Partial<PartyRow> = {}): PartyRow => ({
  type: 'فاتورة بيع', date: '2026-12-30', partyId: 1, createdById: 9, debit: 50000, credit: 0, ...o,
});
const party = (id: number) => (id === 99 ? undefined : { uid: `p${id}`, name: `عميل ${id}`, currency: id === 2 ? 'USD' : 'EGP' });
const add = (o: Partial<PartyRow> = {}) => ({ before: null, after: row(o) });
const del = (o: Partial<PartyRow> = {}) => ({ before: row(o), after: null });
const msg = (ev: any[], actor?: string) => composePartyMessages(ev, party, actor);

test('إضافة على حساب بدون نقدية', () => {
  assert.deepEqual(msg([add()], 'محمود'), [{ title: 'حساب عميل 1', body: 'عليه 50,000 ج · فاتورة بيع\nبواسطة: محمود', url: '/ledger?p=p1' }]);
});
test('له بالدولار، وسطر عليه وله معاً', () => {
  assert.equal(msg([add({ partyId: 2, type: 'تحصيل', debit: 0, credit: 10.5 })])[0].body, 'له 10.5 $ · تحصيل');
  assert.equal(msg([add({ debit: 5, credit: 5 })])[0].body, 'عليه 5 ج وله 5 ج · فاتورة بيع');
});
test('إعادة التسجيل بنفس الأرقام لا ترسل شيئاً', () => {
  assert.deepEqual(msg([del(), add({ createdById: 3, debit: 50000.0001 })]), []);
});
test('تعديل المبلغ أو التاريخ = تعديل واحد', () => {
  assert.equal(msg([del(), add({ debit: 40000 })])[0].body, 'تعديل: فاتورة بيع\nمن عليه 50,000 ج إلى عليه 40,000 ج');
  assert.equal(msg([{ before: row(), after: row({ date: '2026-12-01' }) }])[0].body, 'تعديل: عليه 50,000 ج · فاتورة بيع\nالتاريخ من 2026-12-30 إلى 2026-12-01');
});
test('نقل الحركة من حساب لآخر: إشعار لكل حساب', () => {
  const m = msg([{ before: row(), after: row({ partyId: 3 }) }]);
  assert.deepEqual(m.map((x) => x.title), ['حساب عميل 1', 'حساب عميل 3']);
  assert.match(m[0].body, /^حذف: /);
});
test('حساب محذوف مع حركاته', () => {
  assert.deepEqual(msg([del({ partyId: 99 })]), [{ title: 'حساب محذوف', body: 'حذف: عليه 50,000 ج · فاتورة بيع', url: '/ledger' }]);
});
test('أكثر من 3 حسابات = إشعار واحد', () => {
  assert.equal(msg([1, 2, 3].map((partyId) => add({ partyId }))).length, 3);
  const m = msg([1, 2, 3, 4, 5, 6].map((partyId) => add({ partyId })));
  assert.equal(m.length, 1);
  assert.equal(m[0].title, 'حركة على 6 حسابات');
  assert.match(m[0].body, /و1 غيرها$/);
});
test('حركات كثيرة على حساب واحد تتلخص', () => {
  assert.equal(msg([1, 2, 3, 4].map((debit) => add({ debit })))[0].body, 'تغييرات في عملية واحدة: إضافة 4\nصافي الحركة: عليه 10 ج');
});
test('رقم منفذ العملية يصل للمجموعة حتى لا يُشعَر بعمله', () => {
  const tr = new RequestTracker();
  tr.finish(tr.begin('يوسف', 1000, 7), 1300);
  assert.equal(readyGroups([{ txid: 'a', at: new Date(1100) }], (t) => tr.during(t), 9000)[0].actorId, 7);
});
