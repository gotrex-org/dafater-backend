import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { ClientAccount, LATE_AFTER_DAYS, lateClients } from './late-clients';

const now = new Date('2026-12-31T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
const acc = (uid: string, p: Partial<ClientAccount> = {}): ClientAccount => ({
  uid, name: uid, currency: 'EGP', balance: 100, lastCollection: null, firstMovement: daysAgo(200), ...p,
});
const ids = (...list: ClientAccount[]) => lateClients(list, now).map((c) => c.id);

test('العد من آخر تحصيل', () => {
  assert.deepEqual(ids(
    acc('late', { lastCollection: daysAgo(LATE_AFTER_DAYS + 1) }),
    acc('recent', { lastCollection: daysAgo(LATE_AFTER_DAYS - 1) }),
  ), ['late']);
});

test('من ليس عليه رصيد لا يظهر', () => {
  assert.deepEqual(ids(acc('zero', { balance: 0 }), acc('credit', { balance: -50 }), acc('dust', { balance: 0.001 })), []);
});

test('من لم يسدد من قبل يُحسب من أول حركة', () => {
  assert.deepEqual(ids(acc('new', { firstMovement: daysAgo(5) }), acc('old', { firstMovement: daysAgo(40) })), ['old']);
});

test('رصيد افتتاحي بدون حركات يظهر، والأقدم أولاً', () => {
  const list = lateClients([acc('b', { lastCollection: daysAgo(40) }), acc('a', { lastCollection: daysAgo(90) }), acc('opening', { firstMovement: null })], now);
  assert.deepEqual(list.map((c) => [c.id, c.days]), [['opening', null], ['a', 90], ['b', 40]]);
});
