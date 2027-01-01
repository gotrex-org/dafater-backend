// جروبات واتساب من طرف لطرف على قاعدة بيانات تجريبية، بواتساب وهمي وخدمة قراءة وهمية (يكتب بيانات — لا يُشغَّل على الموقع).
// DATABASE_URL=… JWT_SECRET=… OWNER=user:pass npm run build && node test/wa-groups.e2e.mjs
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// ---- خدمة قراءة وهمية: ترد حسب نص الرسالة وتحتفظ بآخر طلب
const seen = { reads: [], digests: 0, broken: 0 };
const fake = createServer((req, res) => {
  let body = ''; req.on('data', (c) => (body += c)); req.on('end', () => {
    const b = JSON.parse(body);
    const parts = b.messages[0].content;
    const json = (o, stop = 'end_turn') => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: b.model, stop_reason: stop, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: o ? [{ type: 'text', text: JSON.stringify(o) }] : [] })); };
    if (typeof parts === 'string') { seen.digests++; return json({ summary: 'نزل زيت واترفع أرز' }); }
    if (seen.broken-- > 0) return json(null, 'schema_enforcement_failed');
    seen.reads.push(b);
    const messages = parts.filter((p) => p.type === 'text' && p.text.startsWith('[m')).map((p) => {
      const [, ref, text] = /^\[(m\d+)\] [^:]*:\d\d · [^:]*: ([\s\S]*)$/.exec(p.text);
      const mv = [...text.matchAll(/(نزل|اترفع) (\d+) (بلتة|كرتونة|شيكارة) (\S+)/g)].map((x) => ({ direction: x[1] === 'نزل' ? 'IN' : 'OUT', qty: +x[2], unit: x[3], item: x[4], product: null, vehicle: /عربية (\d+)/.exec(text)?.[1] ?? null, party: null }));
      return { ref, goods: !!mv.length || text.includes('؟'), unclear: text.includes('؟') ? 'كام؟' : null, movements: mv };
    });
    json({ messages });
  });
});
await new Promise((r) => fake.listen(0, r));
process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${fake.address().port}`;
process.env.ANTHROPIC_API_KEY = 'test';

const { NestFactory } = require('@nestjs/core');
const { ValidationPipe } = require('@nestjs/common');
const { AppModule } = require('../dist/app.module');
const { UidSerializerInterceptor } = require('../dist/common/uid-serializer.interceptor');
const { WaLinkService } = require('../dist/modules/wa-groups/link/wa-link.service');
const { ReadingService } = require('../dist/modules/wa-groups/read/reading.service');
const { PrismaService } = require('../dist/prisma/prisma.service');
const app = await NestFactory.create(AppModule, { logger: ['error'] });
app.setGlobalPrefix('api');
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true, transformOptions: { enableImplicitConversion: true } }));
app.useGlobalInterceptors(new UidSerializerInterceptor());
await app.listen(0);
const API = (await app.getUrl()).replace('[::1]', 'localhost');
const db = app.get(PrismaService); const link = app.get(WaLinkService); const reading = app.get(ReadingService);
link.timing = { poll: 40, qr: 5000, open: 1500, load: 5000, code: 400 };

// ---- واتساب وهمي: script يصف ما يحدث في كل فتح
const NAME = 'مخزن التجربة';
let nextId = 0; let script; let forgets = 0; const finds = []; const phones = [];
const msg = (text, o = {}) => ({ waId: o.id ?? `T${++nextId}`, sender: 'سيد', fromMe: false, type: 'text', text, sentAt: new Date(o.at ?? Date.now()), revoked: false, fileName: null, ...o.more });
link.browser = { configured: true, forget: async () => { forgets++; }, open: async () => {
  if (script.fail) throw new Error('المتصفح');
  let i = 0; const states = script.states ?? [{ at: 'in' }];
  return { state: async () => states[Math.min(i++, states.length - 1)], usePhone: async (p) => { phones.push(p); i = 0; states.splice(0, states.length, ...(script.afterPhone ?? [{ at: 'waiting' }])); }, phone: async () => '201000000000', close: async () => {},
    find: async (n) => { finds.push(n); return n === NAME ? { status: 'FOUND' } : n === 'محمد' ? { status: 'NOT_GROUP' } : { status: 'NOT_FOUND', similar: n === 'التجربة' ? [NAME] : [] }; },
    read: async () => { if (script.readFail) throw new Error('الصفحة'); return script.list ?? []; } };
} };
const pass = (list) => ({ list });

const j = async (path, { method = 'GET', body, token = owner } = {}) => {
  const res = await fetch(`${API}/api${path}`, { method, body: body && JSON.stringify(body), headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) } });
  const text = await res.text(); let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
};
const good = async (...a) => { const r = await j(...a); assert.ok(r.status < 300, `${a[0]} ${r.status} ${JSON.stringify(r.data)}`); return r.data; };
let owner;
const [username, password] = process.env.OWNER.split(':');
owner = (await j('/auth/login', { method: 'POST', body: { username, password }, token: '' })).data.token;
assert.ok(owner);
const until = async (f, what) => { for (let i = 0; i < 200; i++) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 50)); } throw new Error(`انتهى الوقت: ${what}`); };
const idle = () => until(async () => (await good('/wa-groups/link')).phase === 'idle' && !reading.busy, 'المزامنة');
const sync = async (list) => { script = pass(list); await good('/wa-groups/sync', { method: 'POST' }); await idle(); };
let n = 0; const ok = (t) => console.log(`ok ${++n} ${t}`);

try {
  const day = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
  assert.equal((await j('/wa-groups/link', { token: '' })).status, 401);
  await db.waLink.deleteMany();
  assert.deepEqual((await Promise.all(Array.from({ length: 12 }, () => j('/wa-groups/link')))).map((r) => r.status), Array(12).fill(200));
  assert.equal((await j('/wa-groups/sync', { method: 'POST' })).status, 400);
  ok('بدون دخول 401، والتحديث قبل الربط مرفوض');

  // ربط برقم الموبايل: رقم خطأ، وواتساب لا يرسل كوداً، ثم كود ودخول، ومن حساب مازن عامر
  const mazen = await db.user.create({ data: { name: 'مازن عامر', username: `mazen-${Date.now()}`, pinHash: (await db.user.findFirst({ where: { username } })).pinHash, views: [] } });
  const enter = async () => (await j('/auth/login', { method: 'POST', body: { username: mazen.username, password }, token: '' })).data;
  assert.equal((await j('/wa-groups/link', { method: 'POST', token: (await enter()).token })).status, 403);
  await db.user.update({ where: { id: mazen.id }, data: { views: ['whatsapp'] } });
  const his = await enter(); assert.equal(his.user.linksWa, true);
  const link1 = (phone) => j('/wa-groups/link', { method: 'POST', body: { phone }, token: his.token });
  assert.equal((await link1('0100')).status, 400);
  script = { states: [{ at: 'qr', qr: 'Q' }] };
  await link1('0100 123 4567'); await idle();
  assert.match((await good('/wa-groups/link')).lastError, /لم يرسل واتساب كود الربط/);
  script = { states: [{ at: 'waiting' }, { at: 'qr', qr: 'Q' }], afterPhone: [{ at: 'waiting' }, ...Array(20).fill({ at: 'code', code: 'AB12CD3E' }), { at: 'waiting' }, { at: 'in' }] };
  assert.equal((await link1('+20 100 1234567')).status, 204);
  const shown = await until(async () => { const s = (await j('/wa-groups/link', { token: his.token })).data; return s.code && s; }, 'الكود');
  assert.deepEqual([shown.code, shown.qr], ['AB12CD3E', null]);
  await until(async () => (await good('/wa-groups/link')).linked, 'الربط بالرقم'); await idle();
  assert.equal((await good('/wa-groups/link')).code, null);
  assert.deepEqual(phones, ['201001234567', '201001234567']);
  assert.equal((await j('/wa-groups/link', { method: 'DELETE', token: his.token })).status, 204);
  assert.equal((await good('/wa-groups/link')).linked, false);
  await j('/wa-groups/groups', { method: 'POST', body: { name: 'جروب مازن' }, token: his.token });
  const mine = (await good('/wa-groups/groups')).find((x) => x.name === 'جروب مازن');
  assert.equal((await j(`/wa-groups/groups/${mine.id}`, { method: 'DELETE', token: his.token })).status, 204);
  assert.ok(!(await good('/wa-groups/groups')).some((x) => x.name === 'جروب مازن'));
  assert.equal((await j(`/wa-groups/groups/${mine.id}/rules/x`, { method: 'DELETE', token: his.token })).status, 202); // أي حذف آخر ينتظر المالك
  await db.user.update({ where: { id: mazen.id }, data: { name: 'اسم آخر' } });
  assert.equal((await j('/wa-groups/link', { method: 'POST', token: his.token })).status, 403);
  await db.user.delete({ where: { id: mazen.id } });
  ok('الربط برقم الموبايل من حساب مازن عامر، ومرفوض لغيره');

  // ربط
  await good('/wa-groups/groups', { method: 'POST', body: { name: `  ${NAME} ` } });
  assert.equal((await j('/wa-groups/groups', { method: 'POST', body: { name: 'مخزن  التجربه' } })).status, 400);
  assert.equal((await j('/wa-groups/groups', { method: 'POST', body: { name: ' ' } })).status, 400);
  const byName = async (n) => (await good('/wa-groups/groups')).find((x) => x.name === n);
  assert.equal((await byName(NAME)).status, 'SEARCHING');
  const wh = await db.warehouse.findFirst(); const [oil, rice] = await db.product.findMany({ where: { service: false, hidden: false }, take: 2 });
  const g = (await byName(NAME)).id;
  await good(`/wa-groups/groups/${g}`, { method: 'PATCH', body: { warehouseId: wh.uid, instructions: 'اكتب الزيت أولاً' } });
  script = { states: [{ at: 'waiting' }, ...Array(20).fill({ at: 'qr', qr: 'QR-1' }), { at: 'waiting' }, { at: 'in' }], list: [msg('نزل 3 بلتة زيت', { id: 'H1', at: Date.now() - 60_000 })] };
  await good('/wa-groups/link', { method: 'POST' });
  assert.match((await until(async () => { const s = await good('/wa-groups/link'); return s.qr && s; }, 'QR')).qr, /^data:image\/png/);
  await until(async () => (await good('/wa-groups/link')).linked, 'الربط'); await idle();
  let s = await good('/wa-groups/link');
  assert.deepEqual([s.phone, s.qr], ['201000000000', null]);
  assert.equal(new Date(s.nextSyncAt) - new Date(s.lastSyncAt), 3 * 3600_000);
  const found = await byName(NAME);
  assert.deepEqual([found.status, found.messages, !!found.lastAt], ['FOUND', 1, true]);
  assert.equal(await db.waMovement.count(), 1);
  ok('الاسم يُكتب قبل الربط، والكود يظهر، والجروب يُوجد وتُقرأ رسائله، والقادم بعد 3 ساعات');

  script = pass([]);
  await good('/wa-groups/groups', { method: 'POST', body: { name: 'التجربة' } }); await idle();
  const wrong = await byName('التجربة');
  assert.deepEqual([wrong.status, wrong.similar], ['NOT_FOUND', [NAME]]);
  await good(`/wa-groups/groups/${wrong.id}`, { method: 'PATCH', body: { name: 'محمد' } }); await idle();
  assert.equal((await byName('محمد')).status, 'NOT_GROUP');
  assert.equal((await j(`/wa-groups/groups/${wrong.id}`, { method: 'PATCH', body: { name: NAME } })).status, 400);
  await good(`/wa-groups/groups/${wrong.id}`, { method: 'DELETE' });
  finds.length = 0; await good('/wa-groups/sync', { method: 'POST' }); await idle();
  assert.deepEqual(finds, [NAME]);
  ok('«لم أجده» مع الأسماء القريبة، وتصحيح الاسم يبحث فوراً، والمحذوف لا يُبحث عنه');
  const sys = seen.reads[0].system[0].text;
  assert.ok(sys.includes('اكتب الزيت أولاً') && sys.includes(`p${oil.id}: ${oil.name}`));
  assert.equal(seen.reads[0].model, 'claude-opus-5-6');

  const list = () => good(`/wa-groups/groups/${g}/messages`).then((r) => r.data);
  let m = (await list())[0];
  assert.deepEqual([m.movements[0].item, m.movements[0].qty, m.movements[0].unit], ['زيت', 3, 'بلتة']);
  const fix = { movements: [{ was: 0, direction: 'IN', productId: oil.uid, item: oil.name, qty: 120, unit: 'كرتونة' }] };
  const rules = await good(`/wa-groups/messages/${m.id}/suggest`, { method: 'POST', body: fix });
  assert.equal(rules.length, 2);
  await sync([msg('نزل 2 بلتة زيت', { id: 'B' }), msg('نزل 2 بلتة زيت', { id: 'B' })]);
  const done = await good(`/wa-groups/messages/${m.id}/reading`, { method: 'PUT', body: { ...fix, learn: rules.map((r) => r.key) } });
  assert.deepEqual([done.learned.length, done.updated], [2, 1]);
  await sync([msg('نزل 5 بلتة زيت', { id: 'C' })]);
  let rows = await list();
  assert.deepEqual(rows.map((x) => x.movements[0].qty), [120, 80, 200]);
  assert.ok(rows.every((x) => x.movements[0].product.id === oil.uid));
  ok('الرسالة المكررة مرة واحدة، والتصحيح يصلح السابق ويثبت على الجديد');

  await good(`/wa-groups/messages/${rows[1].id}/reading`, { method: 'PUT', body: { movements: [{ was: 0, direction: 'IN', productId: oil.uid, item: oil.name, qty: 90, unit: 'كرتونة' }], learn: [] } });
  assert.equal((await good(`/wa-groups/groups/${g}/rules`)).length, 2);
  ok('«هذه الرسالة فقط» لا تغيّر ما تعلمه');

  await sync([
    msg('نزل 6 بلتة زيت', { id: 'C' }),
    msg('نزل 9 بلتة زيت', { id: 'H1' }),
    msg('اترفع 10 شيكارة أرز', { id: 'D' }), msg(null, { id: 'D', more: { revoked: true } }),
    msg(null, { id: 'V', more: { type: 'audio', file: { data: Buffer.from('data'), mime: 'audio/ogg; codecs=opus' } } }),
    msg('العربية فين؟', { id: 'Q' }),
    msg('اترفع 40 كرتونة زيت عربية 1234', { id: 'P', more: { type: 'image', file: { data: Buffer.from('data'), mime: 'image/jpeg' } } }),
  ]);
  rows = await list(); const by = async (id) => { const u = (await db.waGroupMessage.findFirst({ where: { waId: id } })).uid; return rows.find((x) => x.id === u); };
  assert.equal((await by('C')).movements[0].qty, 240);
  assert.deepEqual([(await by('H1')).movements[0].qty, (await by('H1')).readStatus], [120, 'UNCLEAR']);
  assert.equal((await by('D')).revoked, true);
  assert.match((await by('V')).question, /صوتية/);
  assert.equal((await by('Q')).question, 'كام؟');
  const P = await by('P');
  assert.deepEqual([P.movements[0].direction, P.movements[0].vehicleNo, P.hasFile], ['OUT', '1234', true]);
  assert.ok(seen.reads.at(-1).messages[0].content.some((c) => c.type === 'image'));
  ok('تعديل الرسالة وحذفها، والصوت والسؤال للمراجعة، والصورة تُقرأ');

  const V = await by('V');
  await good(`/wa-groups/messages/${V.id}/reading`, { method: 'PUT', body: { typed: 'نزل سكر', movements: [{ direction: 'IN', item: 'سكر', qty: 5, unit: null }], learn: [] } });
  const file = await fetch(`${API}/api/wa-groups/messages/${V.id}/media`, { headers: { authorization: `Bearer ${owner}` } });
  assert.deepEqual([file.status, file.headers.get('content-type')], [200, 'audio/ogg']);
  ok('الصوت يُسمع ويكتب المستخدم محتواه');

  // المقارنة والتسجيل
  const period = `from=${day}&to=${day}`;
  let sum = await good(`/wa-groups/groups/${g}/summary?${period}`);
  assert.ok(sum.movements.every((x) => x.state) && sum.digests[0].text);
  const total = sum.items.find((x) => x.item === oil.name);
  assert.deepEqual([total.in, total.out], [120 + 90 + 240, 40]);
  assert.ok(!sum.movements.some((x) => x.message.id === undefined));
  const mf = await good('/manifests', { method: 'POST', body: { date: day, clientName: 'عميل تجربة', vehicleNo: 'س ع د 1234', items: [{ name: oil.name, qty: 38 }] } });
  sum = await good(`/wa-groups/groups/${g}/summary?${period}`);
  const out = () => sum.movements.find((x) => x.direction === 'OUT');
  assert.deepEqual([out().state, out().record.qty], ['DIFF', 38]);
  assert.equal((await j(`/wa-groups/messages/${P.id}/record`, { method: 'POST', body: { direction: 'OUT', type: 'MANIFEST', uids: ['nope'] } })).status, 400);
  await good(`/wa-groups/messages/${P.id}/record`, { method: 'POST', body: { direction: 'OUT', type: 'MANIFEST', uids: [mf.id] } });
  assert.equal((await j(`/wa-groups/messages/${P.id}/record`, { method: 'POST', body: { direction: 'OUT', type: 'MANIFEST', uids: [mf.id] } })).status, 400);
  assert.equal((await j(`/wa-groups/messages/${P.id}/reading`, { method: 'PUT', body: { movements: [], learn: [] } })).status, 400);
  ok('الكمية المختلفة تظهر، والتسجيل مرة واحدة، والمسجل لا يُعدل قبل فك ربطه');

  assert.equal((await j(`/wa-groups/messages/${V.id}/reading`, { method: 'PUT', body: { movements: [{ direction: 'IN', item: 'x', qty: 0 }], learn: [] } })).status, 400);
  await good(`/wa-groups/messages/${V.id}/record`, { method: 'POST', body: { direction: 'IN', type: 'NONE', always: true } });
  assert.equal((await good('/wa-groups/groups')).find((x) => x.id === g).recordIn, 'NONE');
  ok('كمية صفر مرفوضة، و«لا تُسجل دائماً» تصبح اختيار الجروب');

  seen.broken = 1;
  await sync([msg('نزل 1 بلتة زيت', { id: 'F' })]);
  assert.equal((await db.waGroupMessage.findFirst({ where: { waId: 'F' } })).readStatus, 'FAILED');
  reading.kick(); await idle();
  assert.equal((await db.waGroupMessage.findFirst({ where: { waId: 'F' }, include: { movements: true } })).movements[0].qty, 40);
  ok('رد غير صالح من القراءة لا يُحفظ، وتنجح الإعادة');

  const corrected = await db.waMovement.findMany({ where: { message: { corrected: true } }, orderBy: { id: 'asc' } });
  await good(`/wa-groups/groups/${g}/rules`, { method: 'POST', body: { text: 'سيد هو أمين المخزن' } });
  await good(`/wa-groups/groups/${g}/reread`, { method: 'POST' }); await idle();
  assert.ok(seen.reads.at(-1).system[0].text.includes('سيد هو أمين المخزن'));
  assert.deepEqual(await db.waMovement.findMany({ where: { message: { corrected: true } }, orderBy: { id: 'asc' } }), corrected);
  ok('إعادة القراءة بالتعليمات الجديدة لا تمس ما راجعه المستخدم');

  script = { readFail: true };
  await good('/wa-groups/sync', { method: 'POST' }); await idle();
  s = await good('/wa-groups/link');
  assert.ok(s.linked && s.lastError.includes(NAME) && new Date(s.nextSyncAt) - Date.now() < 16 * 60_000);
  script = { fail: true };
  await good('/wa-groups/sync', { method: 'POST' }); await idle();
  assert.ok((await good('/wa-groups/link')).linked);
  forgets = 0; script = { states: [{ at: 'qr', qr: 'x' }] };
  await good('/wa-groups/sync', { method: 'POST' }); await idle();
  s = await good('/wa-groups/link');
  assert.deepEqual([s.linked, forgets], [false, 1]);
  assert.ok(await db.waRule.count() >= 3 && await db.waGroupMessage.count() > 5);
  ok('عطل: إعادة بعد 15 دقيقة. فصل من الهاتف: الجلسة تُمسح وما تعلمه يبقى');

  script = { states: [{ at: 'qr', qr: 'x' }] };
  await good('/wa-groups/link', { method: 'POST' });
  await until(async () => (await good('/wa-groups/link')).qr, 'QR');
  await good('/wa-groups/link/cancel', { method: 'POST' }); await idle();
  assert.equal((await good('/wa-groups/link')).linked, false);
  script = pass([]);
  await good('/wa-groups/link', { method: 'POST' }); await idle();
  forgets = 0; await good('/wa-groups/link', { method: 'DELETE' });
  assert.deepEqual([forgets, (await good('/wa-groups/link')).linked], [1, false]);
  ok('إلغاء الربط والفصل من دفاتر يمسحان الجلسة');
  console.log(`\n${n} اختبار نجح`);
} catch (e) { console.error(e); process.exitCode = 1; } finally { await app.close(); fake.close(); process.exit(); }
