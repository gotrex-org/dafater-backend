import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { createHash } from 'crypto';
import { EntryType } from '../transactions/dto/transactions.dto';
import { mcpAllowed, pkceMatches, redirectAllowed } from './oauth-rules';
import { CASH_TARGETS, entryHash, mayPost, roleFor, stateOf } from './entries/entry-rules';
import { hiddenFrom } from './tools/hidden-parties';
import { balance, canUse, capLists, day, pageOf } from './tools/tool';

const user = (o: any = {}) => ({ admin: false, isPrimary: false, views: [], ledgerPartyIds: [], treasuryIds: [], ...o }) as any;

test('عنوان الرجوع: Claude فقط', () => {
  for (const ok of ['https://claude.ai/api/mcp/auth_callback', 'http://localhost:3118/callback', 'http://127.0.0.1:5000/callback']) assert.equal(redirectAllowed(ok), true, ok);
  for (const bad of [
    'https://claude.ai.evil.com/api/mcp/auth_callback', 'https://claude.ai/api/mcp/auth_callback?x=1', 'http://claude.ai/api/mcp/auth_callback',
    'http://localhost:3118/callback/../x', 'http://localhost@evil.com:80/callback', 'https://evil.com/callback', 'http://localhost/callback', '', null,
  ]) assert.equal(redirectAllowed(bad), false, String(bad));
});
test('PKCE', () => {
  const v = 'a'.repeat(43);
  const c = createHash('sha256').update(v).digest('base64url');
  assert.equal(pkceMatches(v, c), true);
  assert.equal(pkceMatches('b'.repeat(43), c), false);
  assert.equal(pkceMatches('short', c), false);
  assert.equal(pkceMatches(undefined, c), false);
});
test('الربط لمن في القائمة فقط، وليس لحساب عميل أو اسم مكرر', () => {
  const u = (id: number, name: string, role = 'STAFF') => ({ id, name, role });
  assert.equal(mcpAllowed(1, [u(1, 'مازن عامر'), u(2, 'سيد')], ['مازن عامر']), true);
  assert.equal(mcpAllowed(2, [u(1, 'مازن عامر'), u(2, 'سيد')], ['مازن عامر']), false);
  assert.equal(mcpAllowed(1, [u(1, 'مازن عامر'), u(2, 'مازن  عامر')], ['مازن عامر']), false);
  assert.equal(mcpAllowed(1, [u(1, 'مازن')], ['مازن عامر']), false);
  assert.equal(mcpAllowed(1, [u(1, 'مازن عامر', 'CUSTOMER')], ['مازن عامر']), false);
  assert.equal(mcpAllowed(9, [u(1, 'مازن عامر')], ['مازن عامر']), false);
});
test('الأداة تظهر بصلاحية شاشتها', () => {
  assert.equal(canUse({ views: ['treasury'] }, user({ views: ['invoices'] })), false);
  assert.equal(canUse({ views: ['treasury', 'entry'] }, user({ views: ['entry'] })), true);
  assert.equal(canUse({ views: ['entry'], also: 'entry.pay' }, user({ views: ['entry'] })), false);
  assert.equal(canUse({ views: ['entry'], also: 'entry.pay' }, user({ views: ['entry', 'entry.pay'] })), true);
  assert.equal(canUse({ primary: true }, user({ admin: true })), false); // التقارير للمالك، والمدير لا يراها
  assert.equal(canUse({ primary: true }, user({ isPrimary: true })), true);
  assert.equal(canUse({}, user({ views: ['entry'] })), false);
  assert.equal(canUse({ granted: 'whatsapp' }, user({ admin: true })), false); // واتساب بإذن المالك بالاسم
  assert.equal(canUse({ granted: 'whatsapp' }, user({ views: ['whatsapp'] })), true);
  assert.equal(canUse({ granted: 'whatsapp' }, user({ isPrimary: true })), true);
});
test('تسجيل كل نوع بصلاحيته الفرعية', () => {
  assert.equal(mayPost(EntryType.COLLECT, user({ views: ['entry'] })), false);
  assert.equal(mayPost(EntryType.COLLECT, user({ views: ['entry', 'entry.collect'] })), true);
  assert.equal(mayPost(EntryType.COLLECT, user({ views: ['entry.collect'] })), false);
  assert.equal(mayPost(EntryType.ADJUST, user({ admin: true })), false); // نوع غير متاح حتى للمدير
});
test('الجهات التي لها قواعد خاصة غير متاحة', () => {
  for (const t of ['goods', 'shipping', 'loading', 'cartons', 'account']) assert.equal((CASH_TARGETS as readonly string[]).includes(t), false);
  assert.equal(roleFor({ type: EntryType.CASH, cashTarget: 'custody' } as any), 'PERSON');
  assert.equal(roleFor({ type: EntryType.TRANSFER } as any), null);
});
test('بصمة الحركة لا تتأثر بترتيب الحقول وتتأثر بالمبلغ', () => {
  const a: any = { type: 'collect', amount: 5, date: '2026-12-31', note: undefined };
  assert.equal(entryHash(a), entryHash({ date: '2026-12-31', amount: 5, type: 'collect' } as any));
  assert.notEqual(entryHash(a), entryHash({ ...a, amount: 6 }));
});
test('حالة الطلب', () => {
  const now = new Date('2026-12-31T10:00:00Z');
  assert.equal(stateOf({ status: 'PENDING', expiresAt: new Date('2026-12-31T10:00:01Z') }, now), 'pending');
  assert.equal(stateOf({ status: 'PENDING', expiresAt: now }, now), 'expired');
  assert.equal(stateOf({ status: 'POSTED', expiresAt: new Date(0) }, now), 'posted');
});
test('الطرف المخفي لا يظهر اسمه', () => {
  const h = hiddenFrom([{ uid: 'u1', name: 'أحمد' }]);
  assert.equal(h.uid('u1'), true);
  assert.equal(h.uid(null), false);
  assert.equal(h.name('أحمد'), 'طرف مخفي');
  assert.equal(h.name('سيد'), 'سيد');
});
test('الرصيد والصفحات والقوائم الطويلة', () => {
  assert.deepEqual(balance(-12.345, 'USD'), { amount: 12.35, currency: 'USD', side: 'له' });
  assert.equal(balance(5).side, 'عليه');
  const p = pageOf(Array.from({ length: 120 }, (_, i) => i), 3, (x) => x);
  assert.deepEqual([p.rows.length, p.rows[0], p.total, p.pages], [20, 100, 120, 3]);
  assert.equal((capLists({ a: Array(60).fill(1) }) as any).a.total, 60);
});
test('التاريخ', () => {
  assert.equal(day.safeParse('2026-12-31').success, true);
  assert.equal(day.safeParse('2026-02-30').success, false);
  assert.equal(day.safeParse('31/12/2026').success, false);
});
