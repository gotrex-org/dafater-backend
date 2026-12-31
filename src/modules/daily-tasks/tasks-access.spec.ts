import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seesTasks } from './tasks-access';

test('مهام معلقة: المالك ومحمود فرحات ومازن عامر فقط', () => {
  assert.equal(seesTasks({ name: 'يوسف', isPrimary: true }), true);
  assert.equal(seesTasks({ name: ' محمود  فرحات ', isPrimary: false }), true);
  assert.equal(seesTasks({ name: 'مازن عامر', isPrimary: false }), true);
  assert.equal(seesTasks({ name: 'محمود', isPrimary: false }), false);
  assert.equal(seesTasks({ name: 'نور', isPrimary: false }), false);
  assert.equal(seesTasks({ name: 'محمود فرحات', role: 'CUSTOMER' }), false);
});
