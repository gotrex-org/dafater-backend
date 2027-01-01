import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare, type Recorded, type Told } from './manage/compare';
import { smaller } from './read/image';
import { cleanNo, paperDay, sameDoc, totalProblem } from './read/paper';
import { applyRules, suggestRules, type RawMovement, type RuleData } from './read/rules';
import { parseStamp, toMessages, type Row } from './receive/chat-message';
import { intlPhone, latinDigits } from './text';
import { linksWa } from './wa-access';

const products = [{ id: 1, name: 'زيت عافية 1 لتر', unit: 'كرتونة' }, { id: 2, name: 'أرز الضحى', unit: 'شيكارة' }, { id: 3, name: 'سكر', unit: null }];
const raw = (o: Partial<RawMovement> = {}): RawMovement => ({ direction: 'IN', rawItem: 'زيت', rawQty: 3, rawUnit: 'بلتة', vehicleNo: null, partyName: null, ...o });

test('تصحيح مرة واحدة يثبت: الاسم والوحدة معاً على رسالة جديدة', () => {
  const before = [applyRules(raw(), [], products)];
  assert.deepEqual([before[0].productId, before[0].qty, before[0].unit], [null, 3, 'بلتة']);
  const rules = suggestRules('نزل 3 بلتة زيت', before, [{ was: 0, direction: 'IN', productId: 1, item: 'زيت عافية 1 لتر', qty: 120, unit: 'كرتونة' }]);
  assert.deepEqual(rules.map((r) => r.text), ['«زيت» = زيت عافية 1 لتر', 'بلتة زيت عافية 1 لتر = 40 كرتونة']);
  const next = applyRules(raw({ rawQty: 5 }), rules.map((r) => r.data), products);
  assert.deepEqual([next.productId, next.qty, next.unit], [1, 200, 'كرتونة']);
});

test('السعر يتحول مع الوحدة وقيمة السطر ثابتة', () => {
  const rules: RuleData[] = [{ kind: 'UNIT', productId: 1, item: 'زيت', from: 'بلتة', factor: 40, to: 'كرتونة' }];
  const m = applyRules({ ...raw({ rawItem: 'زيت عافية 1 لتر', rawPrice: 20_000 }) }, rules, products);
  assert.deepEqual([m.qty, m.price, m.qty * m.price!], [120, 500, 60_000]);
  assert.equal(applyRules(raw(), rules, products).price, null);
});

test('إجمالي الورقة يُراجع مع الأصناف', () => {
  const rows = [{ qty: 150, price: 550 }, { qty: 100, price: 400 }];
  assert.equal(totalProblem(rows, 122_500), null);
  assert.equal(totalProblem(rows, null), null);
  assert.match(totalProblem(rows, 132_500)!, /122,500.*132,500/);
  assert.match(totalProblem([...rows, { qty: 1, price: null }], 122_500)!, /غير واضح/);
});

test('تاريخ الإذن ورقمه، وتكراره لنفس المورد', () => {
  assert.equal(paperDay('2026-12-31', '2026-12-31'), '2026-12-31');
  for (const bad of ['2025-12-31', '2027-02-01', '2026-02-30', '31/12/2026', null]) assert.equal(paperDay(bad, '2026-12-31'), null, String(bad));
  assert.equal(cleanNo(' ١٧٤٧ '), '1747');
  const doc = (id: number, docNo: string | null, partyName: string | null) => ({ id, docNo, sentAt: new Date(id), movements: [{ partyName }] });
  const old = [doc(1, '1747', 'الصحابة')];
  assert.ok(sameDoc(doc(2, '1747', 'الصحابه'), old));
  assert.ok(sameDoc(doc(2, '1747', null), old));
  for (const other of [doc(2, '1747', 'النور'), doc(2, '1748', 'الصحابة'), doc(2, null, 'الصحابة'), doc(1, '1747', 'الصحابة')]) assert.equal(sameDoc(other, old), null);
});

test('الصورة الكبيرة تُصغّر، والصغيرة والتالفة كما هي', async () => {
  const { default: sharp } = await import('sharp');
  const noise = await sharp({ create: { width: 2600, height: 2600, channels: 3, background: 'white', noise: { type: 'gaussian', mean: 128, sigma: 40 } } }).jpeg({ quality: 95 }).toBuffer();
  const out = await smaller(noise, 'image/jpeg', 450 * 1024);
  assert.ok(out.data.length < noise.length / 2);
  const small = Buffer.from('x');
  assert.equal((await smaller(small, 'image/png', 10)).data, small);
  assert.equal((await smaller(small, 'image/png', 0)).mime, 'image/png');
});

test('رقم الربط يُكتب بأي شكل', () => {
  for (const s of ['+20 100 1234567', '01001234567', '٠١٠٠١٢٣٤٥٦٧', '00201001234567', '+20 0100 123 4567', '1001234567']) assert.equal(intlPhone(s), '201001234567', s);
  assert.equal(intlPhone('+966 50 123 4567'), '966501234567');
  for (const s of ['', '0100123', 'abc', '0100123456789012345']) assert.equal(intlPhone(s), null, s);
});

test('الربط للمالك ومازن عامر بصلاحية واتساب فقط', () => {
  assert.equal(linksWa({ name: 'يوسف', isPrimary: true }), true);
  assert.equal(linksWa({ name: 'مازن  عامر ', views: ['whatsapp'] }), true);
  assert.equal(linksWa({ name: 'مازن عامر', views: [] }), false);
  assert.equal(linksWa({ name: 'محمود', views: ['whatsapp'] }), false);
  assert.equal(linksWa({ name: 'مازن عامر', role: 'CUSTOMER', views: ['whatsapp'] }), false);
});

test('وحدة صنف لا تطبق على صنف آخر', () => {
  const rules: RuleData[] = [{ kind: 'UNIT', productId: 1, item: 'زيت', from: 'بلتة', factor: 40, to: 'كرتونة' }];
  const m = applyRules(raw({ rawItem: 'ارز الضحي' }), rules, products);
  assert.deepEqual([m.productId, m.qty, m.unit], [2, 3, 'بلتة']);
});

test('تغيير الاتجاه أو «ليست بضاعة» يُحفظ كمثال', () => {
  const before = [applyRules(raw({ rawItem: 'سكر', rawUnit: null, rawQty: 50 }), [], products)];
  const flip = suggestRules('50 سكر مع سيد', before, [{ was: 0, direction: 'OUT', productId: 3, item: 'سكر', qty: 50, unit: null }]);
  assert.equal(flip.length, 1);
  assert.match(flip[0].text, /= اترفع 50 سكر$/);
  assert.match(suggestRules('50 سكر بكام', before, [])[0].text, /ليست بضاعة$/);
});

test('بدون تغيير لا توجد قواعد، وفرق العدد ليس معنى وحدة', () => {
  const before = [applyRules(raw(), [], products)];
  assert.deepEqual(suggestRules('x', before, [{ was: 0, direction: 'IN', productId: null, item: 'زيت', qty: 3, unit: 'بلتة' }]), []);
  const r = suggestRules('نزل ٣ بلتة زيت', before, [{ was: 0, direction: 'IN', productId: null, item: 'زيت', qty: 100, unit: 'كرتونة' }]);
  assert.deepEqual(r.map((x) => x.data.kind), ['EXAMPLE']);
});

const told = (o: Partial<Told>): Told => ({ id: 1, day: '2026-12-30', direction: 'OUT', productId: 1, item: 'زيت', qty: 400, vehicleNo: null, recordUid: null, ...o });
const rec = (o: Partial<Recorded>): Recorded => ({ uid: 'm1', type: 'MANIFEST', no: '7', day: '2026-12-30', direction: 'OUT', item: 'زيت', productId: 1, qty: 400, vehicleNo: null, ...o });

test('المقارنة: مطابق ومختلف وغير مسجل، وكل سطر مسجل مرة واحدة', () => {
  assert.equal(compare([told({})], [rec({})]).get(1)!.state, 'MATCH');
  assert.equal(compare([told({})], [rec({ qty: 380 })]).get(1)!.state, 'DIFF');
  assert.equal(compare([told({})], [rec({ day: '2026-12-20' })]).get(1)!.state, 'MISSING');
  assert.equal(compare([told({})], [rec({ direction: 'IN' })]).get(1)!.state, 'MISSING');
  const two = compare([told({ id: 1 }), told({ id: 2 })], [rec({})]);
  assert.deepEqual([two.get(1)!.state, two.get(2)!.state], ['MATCH', 'MISSING']);
});

test('المقارنة: نفس العربية أولاً، وعربية أخرى بكمية مختلفة ليست هي', () => {
  const r = compare([told({ vehicleNo: 'س ع د 1234' })], [rec({ uid: 'a', qty: 380, vehicleNo: 'سعد 1234' }), rec({ uid: 'b', vehicleNo: 'ن م ل 9999' })]);
  assert.deepEqual([r.get(1)!.record!.uid, r.get(1)!.state], ['a', 'DIFF']);
  assert.equal(compare([told({ vehicleNo: '1234' })], [rec({ qty: 10, vehicleNo: '9999' })]).get(1)!.state, 'MISSING');
  assert.equal(compare([told({ recordUid: 'x' })], [rec({}), rec({ uid: 'x', day: '2026-12-01', qty: 5 })]).get(1)!.record!.uid, 'x');
});

const now = new Date('2026-12-31T20:00:00Z');
const iso = (pre: string) => parseStamp(pre, now)?.at.toISOString();

test('تاريخ الرسالة: ترتيب اليوم والشهر، والأرقام العربية، والتوقيت الصيفي', () => {
  assert.equal(iso('[17:28, 31/12/2026] سيد: '), '2026-12-31T15:28:00.000Z');
  assert.equal(iso('[5:28 PM, 12/31/2026] سيد: '), '2026-12-31T15:28:00.000Z');
  assert.equal(iso('[٥:٢٨ م، ٣١/١٢/٢٠٢٦] سيد: '), '2026-12-31T15:28:00.000Z');
  assert.equal(iso('[12:05 AM, 2026-07-01] سيد: '), '2026-06-30T21:05:00.000Z');
  assert.equal(parseStamp('[17:28, 31/12/2026] شركة: النور: ', now)!.sender, 'شركة: النور');
  assert.equal(parseStamp('بدون تاريخ', now), null);
});

const row = (o: Partial<Row>): Row => ({ id: 'a', pre: null, time: null, sender: null, fromMe: false, type: 'text', text: 'x', revoked: false, edited: false, fileName: null, ...o });
test('صورة بدون تعليق تأخذ التاريخ والاسم مما قبلها، ونفس الدقيقة تبقى بترتيبها', () => {
  const m = toMessages([row({ id: '1', pre: '[23:58, 30/12/2026] سيد: ' }), row({ id: '2', type: 'image', time: '23:58' }), row({ id: '3', type: 'image', time: '00:03' }), row({ id: '4', pre: '[00:03, 31/12/2026] محمود: ' })], now);
  assert.deepEqual(m.map((x) => x.sender), ['سيد', 'سيد', 'سيد', 'محمود']);
  assert.equal(m[2].sentAt.toISOString().slice(0, 16), '2026-12-30T22:03');
  assert.ok(m.every((x, i) => !i || x.sentAt > m[i - 1].sentAt));
});

test('الأرقام العربية', () => assert.equal(latinDigits('نزل ٣٥٠ و۱۲'), 'نزل 350 و12'));
