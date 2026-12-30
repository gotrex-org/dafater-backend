import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { CashRow, composeMessage, netChanges } from './treasury-changes';
import { readyGroups } from './event-groups';
import { RequestTracker } from './request-tracker';
import { PUSH_HOSTS } from './dto/push.dto';
import { resolveWatchers } from './resolve-watchers';
import { WATCHERS } from './watchers.config';

const row = (o: Partial<CashRow> = {}): CashRow => ({
  type: 'تحصيل', date: '2026-12-27', partyId: 1, categoryId: null, createdById: 9,
  treasuryId: 5, treasuryId2: null, cashIn: 50000, cashOut: 0, cashIn2: 0, cashOut2: 0, ...o,
});
const names = {
  party: (i: number) => ({ 1: 'أحمد علي', 2: 'سيد' } as any)[i],
  category: () => 'كهرباء',
  treasury: (i: number) => ({ 5: 'مكتب عبده باشا', 6: 'الرئيسية' } as any)[i],
};
const T = { id: 5, name: 'مكتب عبده باشا', currency: 'EGP' };
const msg = (ev: any[], t = T, actor?: string) => composeMessage(netChanges(ev, t.id), t, names, actor);

test('إضافة', () => {
  assert.deepEqual(msg([{ before: null, after: row() }], T, 'يوسف'), {
    title: 'خزنة مكتب عبده باشا', body: 'دخل 50,000 ج · تحصيل · أحمد علي\nبواسطة: يوسف',
  });
});
test('إعادة تسجيل بلا تغيير لا ترسل شيئاً', () => {
  assert.equal(msg([{ before: row(), after: null }, { before: null, after: row({ createdById: 3 }) }]), null);
});
test('حذف وإعادة تسجيل بمبلغ مختلف = تعديل واحد', () => {
  assert.equal(msg([{ before: row(), after: null }, { before: null, after: row({ cashIn: 40000 }) }])!.body,
    'تعديل: تحصيل · أحمد علي\nمن دخل 50,000 ج إلى دخل 40,000 ج');
});
test('تغيير الطرف أو التاريخ بنفس المبلغ', () => {
  assert.match(msg([{ before: row(), after: row({ partyId: 2 }) }])!.body, /سيد\nكانت: تحصيل · أحمد علي/);
  assert.match(msg([{ before: row(), after: row({ date: '2026-12-20' }) }])!.body, /التاريخ من 2026-12-27 إلى 2026-12-20/);
});
test('حذف', () => {
  assert.equal(msg([{ before: row({ cashIn: 0, cashOut: 10.5 }), after: null }])!.body, 'حذف: خرج 10.5 ج · تحصيل · أحمد علي');
});
test('تحويل يظهر من الجهتين باتجاه صحيح', () => {
  const t = row({ type: 'تحويل', partyId: null, treasuryId: 5, treasuryId2: 6, cashIn: 0, cashOut: 100, cashIn2: 100 });
  assert.equal(msg([{ before: null, after: t }])!.body, 'خرج 100 ج · تحويل · إلى الرئيسية');
  assert.equal(msg([{ before: null, after: t }], { ...T, id: 6 })!.body, 'دخل 100 ج · تحويل · من مكتب عبده باشا');
});
test('نقل الحركة من الخزنة لأخرى = حذف منها', () => {
  assert.match(msg([{ before: row(), after: row({ treasuryId: 6 }) }])!.body, /^حذف: /);
});
test('خزنة أخرى لا ترسل شيئاً', () => {
  assert.equal(msg([{ before: null, after: row({ treasuryId: 6 }) }]), null);
});
test('عملية كبيرة تتلخص', () => {
  const ev = [1, 2, 3, 4].map((n) => ({ before: null, after: row({ cashIn: n * 100 }) }));
  assert.equal(msg(ev)!.body, 'تغييرات في عملية واحدة: إضافة 4\nالرصيد زاد 1,000 ج');
});
test('أحداث الطلب الواحد مجموعة، وتنتظر انتهاءه', () => {
  const tr = new RequestTracker();
  const r = tr.begin('يوسف', 1000);
  const ev = [{ txid: 'a', at: new Date(1100) }, { txid: 'b', at: new Date(1200) }];
  assert.equal(readyGroups(ev, (t) => tr.during(t), 5000).length, 0);
  assert.equal(readyGroups(ev, (t) => tr.during(t), 70_000).length, 1);
  tr.finish(r, 1300);
  const g = readyGroups(ev, (t) => tr.during(t), 5000);
  assert.equal(g.length, 1);
  assert.equal(g[0].actor, 'يوسف');
});
test('طلبان متزامنان: بلا تخمين للاسم', () => {
  const tr = new RequestTracker();
  const a = tr.begin('يوسف', 1000); const b = tr.begin('محمود', 1000);
  tr.finish(a, 1300); tr.finish(b, 1300);
  const g = readyGroups([{ txid: 'a', at: new Date(1100) }, { txid: 'b', at: new Date(1100) }], (t) => tr.during(t), 9000);
  assert.deepEqual(g.map((x) => x.actor), [undefined, undefined]);
});
test('عناوين خدمات الإشعارات المعروفة فقط', () => {
  for (const u of ['https://fcm.googleapis.com/fcm/send/x', 'https://web.push.apple.com/x', 'https://updates.push.services.mozilla.com/x']) assert.match(u, PUSH_HOSTS);
  for (const u of ['http://fcm.googleapis.com/x', 'https://evil.com/fcm.googleapis.com/', 'https://localhost/', 'https://fcm.googleapis.com.evil.com/']) assert.doesNotMatch(u, PUSH_HOSTS);
});
test('اسم الخزنة لا يتكرر في العنوان', () => {
  const title = (name: string) => msg([{ before: null, after: row() }], { ...T, name })!.title;
  assert.deepEqual(['الخزينة الرئيسية', 'خزنة عبده باشا', 'محمود'].map(title), ['الخزينة الرئيسية', 'خزنة عبده باشا', 'خزنة محمود']);
});
test('النوع المحفوظ بالإنجليزية يظهر بالعربية', () => {
  assert.equal(msg([{ before: null, after: row({ type: 'driverFreight', partyId: null }) }])!.body, 'دخل 50,000 ج · ناولون سائق');
});
test('تحديد المتابعين بالاسم بلا تخمين', () => {
  const w = [{ user: 'مازن عامر', treasuries: ['عبده باشا'] }];
  const t = [{ uid: 'a', name: 'خزنه مكتب عبده باشا' }, { uid: 'b', name: 'الرئيسية' }, { uid: 'c', name: 'مكتب عبده  باشا دولار' }];
  const ok = resolveWatchers(w, [{ id: 1, name: 'مازن' }, { id: 2, name: ' مازن  عامر ' }], t);
  assert.deepEqual([...ok.watch], [[2, ['a', 'c']]]);
  assert.equal(ok.problems.length, 0);
  assert.equal(resolveWatchers(w, [{ id: 1, name: 'مازن' }], t).problems.length, 1);
  assert.equal(resolveWatchers(w, [{ id: 1, name: 'مازن عامر' }, { id: 2, name: 'مازن عامر' }], t).watch.size, 0);
  assert.equal(resolveWatchers(w, [{ id: 1, name: 'مازن عامر' }], []).problems.length, 1);
});

test('التقفيل لمن حُدد له فقط، والإشعارات وحدها لا تكفي', () => {
  const users = [{ id: 1, name: 'مازن عامر' }, { id: 2, name: 'يوسف' }];
  const t = [{ uid: 'a', name: 'مكتب عبده باشا' }];
  const r = resolveWatchers([{ user: 'مازن عامر', treasuries: ['عبده باشا'], closing: true }, { user: 'يوسف', treasuries: ['عبده باشا'] }], users, t);
  assert.deepEqual([...r.closers], [[1, ['a']]]);
  assert.equal(r.watch.size, 2);
});

test('مازن عامر: إشعارات وتقفيل عبده باشا والرئيسية فقط', () => {
  const t = [{ uid: 'a', name: 'خزنه مكتب عبده باشا' }, { uid: 'b', name: 'الخزينة الرئيسية' }, { uid: 'c', name: 'محمود' }];
  const r = resolveWatchers(WATCHERS, [{ id: 1, name: 'مازن عامر' }, { id: 2, name: 'يوسف' }], t);
  assert.deepEqual([...r.watch], [[1, ['a', 'b']]]);
  assert.deepEqual([...r.closers], [[1, ['a', 'b']]]);
  assert.equal(r.problems.length, 0);
});
