// الفاتورة تتربط مرة واحدة، والربط من كشف العربية يسمع في كشف السائق والعكس.
// يُشغَّل على سيرفر يعمل وقاعدة بيانات تجريبية (يكتب ويحذف — لا يُشغَّل على الموقع).
// API=http://localhost:4000 OWNER=user:pass node test/invoice-link-once.e2e.mjs
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';

const API = process.env.API ?? 'http://localhost:4000';
const db = new PrismaClient();
let n = 0, token;
const ok = (name) => console.log(`ok ${++n} ${name}`);
const j = async (method, path, body) => {
  const res = await fetch(`${API}/api${path}`, {
    method, body: body && JSON.stringify(body),
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
};
const good = async (...a) => { const r = await j(...a); assert.ok(r.status < 300, `${a[0]} ${a[1]} ${r.status} ${JSON.stringify(r.data)}`); return r.data; };
const refused = async (re, ...a) => { const r = await j(...a); assert.equal(r.status, 400, JSON.stringify(r.data)); assert.match(JSON.stringify(r.data), re); };

const NAME = `اختبار ربط ${Date.now()}`;
const [username, password] = process.env.OWNER.split(':');
token = (await good('POST', '/auth/login', { username, password })).token;
const party = await db.party.create({ data: { name: NAME, role: 'CLIENT' } });
const supplier = await db.party.create({ data: { name: `${NAME} مورد`, role: 'SUPPLIER' } });
const wh = await db.warehouse.findFirst();
const ct = await db.chargeType.findFirst();
let seq = 0;
const invoice = () => db.invoice.create({ data: { kind: 'SALE', no: `T${++seq}`, date: new Date('2026-12-01'), partyId: party.id, warehouseId: wh.id, charges: { create: { chargeTypeId: ct.id, qty: 1, price: 100 } } }, include: { charges: true } });
const deal = () => db.deal.create({ data: { no: `T${++seq}`, date: new Date('2026-12-01'), clientId: party.id, supplierId: supplier.id, charges: { create: { chargeTypeId: ct.id, qty: 1, price: 100 } } } });
const manifest = (x = {}) => ({ date: '2026-12-02', clientName: NAME, items: [{ name: 'صنف', qty: 5 }], ...x });
const newManifest = (x) => good('POST', '/manifests', manifest(x));
const newTrip = (x = {}) => good('POST', '/driver-trips', { partyId: party.uid, driverName: `سائق ${++seq}`, departureDate: '2026-12-02', agreedFreight: 1000, ...x });
const M = (id) => db.manifest.findUnique({ where: { uid: id } });
const T = (id) => db.driverTrip.findUnique({ where: { uid: id } });

try {
  { // من كشف العربية
    const a = await invoice(), b = await invoice();
    const m1 = await newManifest({ invoiceId: a.uid, vehicleNo: 'أ ب ج 1' });
    await refused(/مربوطة بالفعل: كشف العربية/, 'POST', '/manifests', manifest({ invoiceId: a.uid }));
    const m2 = await newManifest({ vehicleNo: 'أ ب ج 2' });
    await refused(/مربوطة بالفعل: كشف العربية/, 'PATCH', `/manifests/${m2.id}`, { invoiceId: a.uid });
    await refused(/مربوطة بالفعل/, 'POST', '/manifests', manifest({ invoiceId: a.uid, vehicleSource: 'CLIENT_OFFICE' }));
    assert.equal((await M(m2.id)).invoiceId, null);
    ok('فاتورة مربوطة وقت عملها لا تُربط بكشف ثانٍ');
    await good('PATCH', `/manifests/${m1.id}`, { invoiceId: a.uid, note: 'x' });
    ok('حفظ نفس الكشف بنفس الفاتورة مسموح');
    let l = await good('GET', `/manifests/linked-docs?clientName=${encodeURIComponent(NAME)}&manifestId=${m2.id}`);
    assert.deepEqual(l.map((x) => [x.docId, x.type]), [[a.uid, 'invoice']]);
    l = await good('GET', `/manifests/linked-docs?clientName=${encodeURIComponent(NAME)}&manifestId=${m1.id}`);
    assert.equal(l.length, 0);
    ok('قائمة الاختيار تعرف المربوط ومكانه');
    await good('PATCH', `/manifests/${m1.id}`, { invoiceId: '', dealId: '' });
    await good('PATCH', `/manifests/${m2.id}`, { invoiceId: a.uid });
    ok('بعد فك الربط تُربط بكشف آخر');

    const t = await newTrip({ manifestId: m2.id });
    assert.equal((await T(t.id)).invoiceId, a.id);
    await good('PATCH', `/manifests/${m2.id}`, { invoiceId: b.uid });
    assert.equal((await T(t.id)).invoiceId, b.id);
    await good('PATCH', `/manifests/${m2.id}`, { invoiceId: '', dealId: '' });
    assert.equal((await T(t.id)).invoiceId, null);
    ok('ربط وتغيير وفك من كشف العربية يصل لرحلة السائق');

    // العكس
    await good('PATCH', `/driver-trips/${t.id}/invoice`, { invoiceId: a.uid });
    assert.equal((await M(m2.id)).invoiceId, a.id);
    await db.invoiceCharge.update({ where: { id: a.charges[0].id }, data: { manifestId: (await M(m2.id)).id } });
    await good('PATCH', `/driver-trips/${t.id}/invoice`, { invoiceId: b.uid });
    assert.equal((await M(m2.id)).invoiceId, b.id);
    assert.equal((await db.invoiceCharge.findUnique({ where: { id: a.charges[0].id } })).manifestId, null);
    await good('PATCH', `/driver-trips/${t.id}/invoice`, { invoiceId: '' });
    assert.equal((await M(m2.id)).invoiceId, null);
    ok('ربط وتغيير وفك من كشف السائق يصل لكشف العربية وبنوده');

    await good('PATCH', `/manifests/${m1.id}`, { invoiceId: a.uid });
    await refused(/مربوطة بالفعل: كشف العربية/, 'PATCH', `/driver-trips/${t.id}/invoice`, { invoiceId: a.uid });
    const c = await good('GET', `/driver-trips/${t.id}/invoice-candidates`);
    assert.deepEqual(c.map((x) => x.id), [b.uid]);
    assert.ok(!('manifests' in c[0]) && !('driverTrip' in c[0]));
    ok('كشف السائق لا يعرض ولا يقبل فاتورة مربوطة بعربية أخرى');
  }
  { // رحلة عليها فاتورة قبل الكشف
    const a = await invoice(), b = await invoice();
    const t = await newTrip({ vehicleNo: 'س ص ع 7' });
    await good('PATCH', `/driver-trips/${t.id}/invoice`, { invoiceId: a.uid });
    const m = await newManifest({ vehicleNo: 'س ص ع 7' });
    assert.equal((await T(t.id)).manifestId, (await M(m.id)).id);
    assert.equal((await M(m.id)).invoiceId, a.id);
    ok('كشف جديد لنفس العربية يأخذ فاتورة رحلتها');

    const t2 = await newTrip({ vehicleNo: 'س ص ع 8' });
    await good('PATCH', `/driver-trips/${t2.id}/invoice`, { invoiceId: b.uid });
    const c = await invoice();
    const m2 = await newManifest({ vehicleNo: 'س ص ع 8', invoiceId: c.uid });
    assert.equal((await T(t2.id)).invoiceId, b.id);
    assert.equal((await T(t2.id)).manifestId, null);
    await refused(/غير فاتورة الرحلة/, 'PATCH', `/driver-trips/${t2.id}`, { manifestId: m2.id });
    await refused(/مربوطة بالفعل: رحلة السائق|مربوطة بالفعل: كشف/, 'PATCH', `/manifests/${m.id}`, { invoiceId: b.uid });
    ok('رحلة وكشف على فاتورتين مختلفتين لا يُربطان ولا تتبدل فاتورة أحدهما');

    const m3 = await newManifest({ invoiceId: b.uid });
    assert.equal((await T(t2.id)).manifestId, (await M(m3.id)).id);
    ok('كشف يُربط بفاتورة الرحلة يرتبط بالرحلة نفسها');
  }
  { // بيع خارجي
    const d = await deal();
    const m = await newManifest({ dealId: d.uid, vehicleNo: 'ك ل م 1' });
    await refused(/البيع الخارجي رقم .* مربوطة بالفعل/, 'POST', '/manifests', manifest({ dealId: d.uid }));
    const t = await newTrip({ manifestId: m.id });
    assert.equal((await T(t.id)).dealId, d.id);
    const t2 = await newTrip();
    await refused(/مربوطة بالفعل/, 'PATCH', `/driver-trips/${t2.id}/invoice`, { dealId: d.uid });
    ok('البيع الخارجي بنفس القاعدة');
  }
  { // ربط قديم مكرر
    const a = await invoice();
    const m1 = await newManifest({ invoiceId: a.uid }), m2 = await newManifest();
    await db.manifest.update({ where: { uid: m2.id }, data: { invoiceId: a.id } });
    await good('PATCH', `/manifests/${m2.id}`, { invoiceId: a.uid, dealId: '', note: 'قديم' });
    assert.equal((await M(m1.id)).invoiceId, a.id);
    ok('كشف قديم مكرر يُحفظ بدون منع');
  }
} finally {
  await db.transaction.deleteMany({ where: { manifest: { clientName: NAME } } });
  await db.driverTrip.deleteMany({ where: { partyId: party.id } });
  await db.manifest.deleteMany({ where: { clientName: NAME } });
  await db.invoice.deleteMany({ where: { partyId: party.id } });
  await db.deal.deleteMany({ where: { clientId: party.id } });
  await db.driver.deleteMany({ where: { name: { startsWith: 'سائق ' }, createdAt: { gte: new Date(Date.now() - 600000) } } });
  await db.party.deleteMany({ where: { id: { in: [party.id, supplier.id] } } });
  await db.$disconnect();
}
