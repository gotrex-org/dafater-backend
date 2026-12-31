import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { splitQty } from './item-split';

const row = (id: number, qty: number | null, posted: number | null = null) => ({ id, qty, posted });
const run = (doc: number, ...rows: ReturnType<typeof row>[]) => {
  const { qty, left } = splitQty(doc, rows);
  return [rows.map((r) => qty.get(r.id)), left];
};

test('بدون اختيار: الكمية كلها متاحة', () => assert.deepEqual(run(800), [[], 800]));
test('كل الكمية: لا يبقى شيء', () => assert.deepEqual(run(800, row(1, null)), [[800], 0]));
test('جزء يترك الباقي', () => assert.deepEqual(run(800, row(1, 300)), [[300], 500]));
test('جزءان والباقي', () => assert.deepEqual(run(800, row(1, 300), row(2, 200)), [[300, 200], 300]));
test('«كل الكمية» مع أجزاء أخرى تأخذ الباقي فقط', () => assert.deepEqual(run(800, row(1, null), row(2, 300)), [[500, 300], 0]));
test('المرحّل كميته مثبّتة وله الأولوية', () => assert.deepEqual(run(800, row(1, 600), row(2, 300, 300)), [[500, 300], 0]));
test('نقص المستند: المجموع لا يتعداه', () => assert.deepEqual(run(400, row(1, 300), row(2, 200)), [[300, 100], 0]));
test('كسور', () => assert.deepEqual(run(0.3, row(1, 0.1), row(2, 0.2)), [[0.1, 0.2], 0]));
