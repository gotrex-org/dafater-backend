// اختبار ربط Claude من طرف لطرف على سيرفر يعمل وقاعدة بيانات تجريبية (يكتب حركات — لا يُشغَّل على الموقع).
// API=http://localhost:4000 OWNER=user:pass STAFF=user:pass node test/mcp.e2e.mjs
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const API = process.env.API ?? 'http://localhost:4000';
const db = new PrismaClient();
const CB = 'https://claude.ai/api/mcp/auth_callback';
let n = 0;
const ok = (name) => console.log(`ok ${++n} ${name}`);
const j = async (path, { token, body, method = body ? 'POST' : 'GET', headers = {} } = {}) => {
  const res = await fetch(`${API}${path}`, {
    method, body: body && JSON.stringify(body),
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
};
const login = async (cred) => {
  const [username, password] = cred.split(':');
  const r = await j('/api/auth/login', { body: { username, password } });
  assert.ok(r.data.token, JSON.stringify(r.data));
  return r.data.token;
};
const form = (o) => fetch(`${API}/api/mcp/oauth/token`, { method: 'POST', body: new URLSearchParams(o) }).then(async (r) => ({ status: r.status, data: await r.json() }));
const connect = async (web) => {
  const reg = await j('/api/mcp/oauth/register', { body: { redirect_uris: [CB] } });
  const verifier = randomBytes(32).toString('base64url');
  const codeChallenge = createHash('sha256').update(verifier).digest('base64url');
  const clientId = reg.data.client_id;
  const ap = await j('/api/mcp/oauth/approve', { token: web, body: { clientId, redirectUri: CB, codeChallenge, state: 's1' } });
  if (ap.status !== 200) return { denied: ap.status };
  const url = new URL(ap.data.redirect);
  assert.equal(url.origin + url.pathname, CB);
  assert.equal(url.searchParams.get('state'), 's1');
  const code = { grant_type: 'authorization_code', code: url.searchParams.get('code'), client_id: clientId, redirect_uri: CB, code_verifier: verifier };
  return { code, clientId };
};
const rpc = (token, method, params = {}) => j('/api/mcp', {
  token, body: { jsonrpc: '2.0', id: 1, method, params }, headers: { accept: 'application/json, text/event-stream' },
});
const call = async (token, name, args = {}) => {
  const r = await rpc(token, 'tools/call', { name, arguments: args });
  const c = r.data.result;
  assert.ok(c, JSON.stringify(r.data));
  return c.isError ? { error: c.content[0].text } : JSON.parse(c.content[0].text);
};
const names = async (token) => (await rpc(token, 'tools/list')).data.result.tools.map((t) => t.name);

try {
  const web = await login(process.env.OWNER);
  const staffWeb = await login(process.env.STAFF);

  // ---- الدخول
  let r = await rpc('nope', 'tools/list');
  assert.equal(r.status, 401);
  const meta = /resource_metadata="([^"]+)"/.exec(r.headers.get('www-authenticate'))[1];
  assert.match(meta, /\/\.well-known\/oauth-protected-resource\/api\/mcp$/);
  r = await j('/.well-known/oauth-protected-resource/api/mcp');
  assert.equal(r.status, 200); assert.match(r.data.resource, /\/api\/mcp$/);
  r = await j('/.well-known/oauth-authorization-server');
  assert.deepEqual(r.data.code_challenge_methods_supported, ['S256']);
  ok('401 يدل على صفحات الاكتشاف');

  r = await j('/api/mcp/oauth/register', { body: { redirect_uris: ['https://evil.com/cb'] } });
  assert.equal(r.status, 400);
  r = await j('/api/mcp/oauth/approve', { body: { clientId: 'x', redirectUri: CB, codeChallenge: 'a'.repeat(43) } });
  assert.equal(r.status, 401);
  r = await j('/api/mcp/oauth/approve', { token: web, body: { clientId: 'x', redirectUri: 'https://evil.com/cb', codeChallenge: 'a'.repeat(43) } });
  assert.equal(r.status, 400);
  ok('عنوان غريب أو بدون دخول: مرفوض');

  const c = await connect(web);
  assert.equal((await form({ ...c.code, code_verifier: 'z'.repeat(43) })).data.error, 'invalid_grant');
  assert.equal((await form(c.code)).data.error, 'invalid_grant'); // المحاولة الخاطئة أحرقت الكود
  const c2 = await connect(web);
  const both = await Promise.all([form(c2.code), form(c2.code)]);
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 400]);
  let t = both.find((x) => x.status === 200).data;
  const old = t;
  t = (await form({ grant_type: 'refresh_token', refresh_token: old.refresh_token, client_id: c2.clientId })).data;
  assert.ok(t.access_token);
  assert.equal((await form({ grant_type: 'refresh_token', refresh_token: old.refresh_token, client_id: c2.clientId })).data.error, 'invalid_grant');
  assert.equal((await rpc(old.access_token, 'tools/list')).status, 401);
  ok('الكود والتجديد مرة واحدة فقط');

  const mcp = t.access_token;
  const init = await rpc(mcp, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  assert.equal(init.data.result.serverInfo.name, 'dafater');

  // ---- توكن Claude لا يعمل خارج الـ MCP، وتوكن الموقع لا يعمل داخله
  for (const p of ['/api/auth/me', '/api/parties', '/api/treasury', '/api/transactions']) assert.equal((await j(p, { token: mcp })).status, 401, p);
  assert.equal((await rpc(web, 'tools/list')).status, 401);
  ok('الفصل بين التصريحين');

  // ---- القراءة = الشاشة
  const all = await names(mcp);
  assert.ok(all.includes('get_report') && all.includes('prepare_cash_entry'));
  assert.ok(!all.some((x) => /closing|whatsapp|user|audit/.test(x)));
  const parties = (await j('/api/parties?pageSize=50', { token: web })).data;
  const mine = await call(mcp, 'search_accounts');
  assert.equal(mine.total, parties.meta.total);
  for (const p of parties.data) {
    const m = mine.rows.find((x) => x.id === p.id);
    assert.ok(Math.abs((m.balance.side === 'له' ? -1 : 1) * m.balance.amount - p.balance) < 0.011, p.name);
  }
  const tr = (await j('/api/treasury?all=true', { token: web })).data.data;
  const mtr = (await call(mcp, 'list_treasuries')).rows;
  assert.equal(mtr.length, tr.length);
  for (const x of tr) assert.ok(Math.abs(mtr.find((m) => m.id === x.id).balance - x.balance) < 0.011, x.name);
  const active = mine.rows.find((x) => x.role === 'عميل' && x.lastActivity) ?? mine.rows[0];
  const led = (await j(`/api/parties/${active.id}/ledger`, { token: web })).data;
  const st = await call(mcp, 'get_account_statement', { accountId: active.id });
  assert.equal(st.total, led.rows.length);
  assert.ok(Math.abs(Math.abs(led.balance) - st.closing.amount) < 0.011);
  ok('الأرصدة والخزن والكشف مطابقة للـ API');

  const out = [mine, mtr, st];
  for (const [tool, args] of [['list_invoices', {}], ['list_treasury_movements', {}], ['search_products', {}], ['list_vehicle_manifests', {}], ['search_drivers', {}], ['get_entry_options', {}]]) {
    const v = await call(mcp, tool, args); assert.ok(!v.error, `${tool}: ${v.error}`); out.push(v);
  }
  const inv = out[3].rows[0]; if (inv) out.push(await call(mcp, 'get_invoice', { invoiceId: inv.id }));
  const prod = out[5].rows[0]; if (prod) out.push(await call(mcp, 'get_product', { productId: prod.id }));
  assert.ok(!/profit|cost|margin|commission|ربح|مكسب/i.test(JSON.stringify(out.map((o) => Object.keys(flat(o))))));
  ok('كل أدوات القراءة تعمل، ولا حقول ربح خارج التقارير');
  for (const report of ['summary', 'profit_loss', 'trade', 'shipping', 'vehicles', 'expenses', 'warehouse_expenses', 'top_clients', 'top_suppliers', 'top_products', 'account_balances', 'custody', 'inactive_clients']) {
    const v = await call(mcp, 'get_report', { report }); assert.ok(!v.error, `${report}: ${v.error}`);
  }
  ok('التقارير كلها تعمل للمالك');

  // ---- تجهيز وتأكيد
  const count = () => db.transaction.count();
  const before = await count();
  const egp = mtr.find((x) => x.currency === 'EGP');
  const client = await db.party.findFirst({ where: { role: 'CLIENT', hidden: false, currency: 'EGP' } });
  const args = { accountId: client.uid, treasuryId: egp.id, amount: 123.45, note: 'اختبار' };
  const p1 = await call(mcp, 'prepare_collection', args);
  assert.ok(p1.confirmUrl, p1.error); assert.equal(p1.summary.account, client.name);
  const p1b = await call(mcp, 'prepare_collection', args);
  assert.equal(p1b.entryId, p1.entryId);
  assert.equal(await count(), before);
  ok('التجهيز لا يكتب حركة، والتكرار يرجع نفس الرابط');

  const E = `/api/claude-entries/${p1.entryId}`;
  for (const [path, body] of [[E], [`${E}/confirm`, {}], [`${E}/cancel`, {}]]) {
    assert.equal((await j(path, { token: mcp, body })).status, 401, path);
    assert.equal((await j(path, { token: staffWeb, body })).status, 404, path);
    assert.equal((await j(path, { body })).status, 401, path);
  }
  assert.equal(await count(), before);
  ok('Claude أو مستخدم آخر أو بدون دخول: لا يمكن التأكيد');

  const five = await Promise.all(Array.from({ length: 5 }, () => j(`${E}/confirm`, { token: web, body: {} })));
  assert.deepEqual(five.map((x) => x.status).sort(), [200, 409, 409, 409, 409]);
  assert.equal(await count(), before + 1);
  const row = await db.transaction.findFirst({ orderBy: { id: 'desc' }, include: { createdBy: true } });
  assert.equal(row.credit, 123.45); assert.equal(row.cashIn, 123.45); assert.equal(row.type, 'تحصيل'); assert.ok(row.createdBy);
  assert.equal((await call(mcp, 'get_prepared_entry', { entryId: p1.entryId })).state, 'posted');
  await new Promise((s) => setTimeout(s, 500));
  const logs = await db.auditLog.findMany({ where: { entityUid: row.uid } });
  assert.equal(logs.length, 1); assert.match(logs[0].summary, /من Claude$/);
  const after = (await call(mcp, 'list_treasuries')).rows.find((x) => x.id === egp.id).balance;
  assert.ok(Math.abs(after - egp.balance - 123.45) < 0.011);
  ok('5 تأكيدات معاً = حركة واحدة، باسم المستخدم ووسم «من Claude»');

  const p2 = await call(mcp, 'prepare_collection', { ...args, amount: 7 });
  assert.equal((await j(`/api/claude-entries/${p2.entryId}/cancel`, { token: web, body: {} })).status, 200);
  assert.equal((await j(`/api/claude-entries/${p2.entryId}/confirm`, { token: web, body: {} })).status, 409);
  const p3 = await call(mcp, 'prepare_collection', { ...args, amount: 8 });
  await db.pendingEntry.update({ where: { uid: p3.entryId }, data: { expiresAt: new Date(0) } });
  const exp = await j(`/api/claude-entries/${p3.entryId}/confirm`, { token: web, body: {} });
  assert.equal(exp.status, 409); assert.match(exp.data.message, /انتهت/);
  assert.equal(await count(), before + 1);
  ok('الملغي والمنتهي لا يُسجَّل');

  const wh = await db.expenseCategory.findFirst({ where: { group: 'WAREHOUSE', hidden: false } });
  const supplier = await db.party.findFirst({ where: { role: 'SUPPLIER', hidden: false } });
  const bad = [
    ['prepare_collection', { ...args, accountId: supplier.uid }], ['prepare_collection', { ...args, treasuryId: 'x' }],
    ['prepare_cash_entry', { direction: 'out', target: 'external', treasuryId: egp.id, amount: 5 }],
    ['prepare_cash_entry', { direction: 'out', target: 'warehouse', treasuryId: egp.id, amount: 5 }],
    ['prepare_treasury_transfer', { fromTreasuryId: egp.id, toTreasuryId: egp.id, amount: 5 }],
    ...(wh ? [['prepare_cash_entry', { direction: 'out', target: 'external', treasuryId: egp.id, amount: 5, categoryId: wh.uid }]] : []),
  ];
  for (const [tool, a] of bad) assert.ok((await call(mcp, tool, a)).error, `${tool} ${JSON.stringify(a)}`);
  for (const a of [{ ...args, amount: -5 }, { ...args, amount: 0 }, { ...args, date: '2026-02-30' }]) {
    const v = (await rpc(mcp, 'tools/call', { name: 'prepare_collection', arguments: a })).data;
    assert.ok(v.error || v.result.isError, JSON.stringify(a));
  }
  const goods = (await rpc(mcp, 'tools/call', { name: 'prepare_cash_entry', arguments: { direction: 'out', target: 'goods', treasuryId: egp.id, amount: 5 } })).data;
  assert.ok(goods.error || goods.result.isError);
  ok('المدخلات الخاطئة مرفوضة وقت التجهيز');

  // كل جهة متاحة تُسجَّل فعلاً
  const ext = await db.expenseCategory.findFirst({ where: { group: 'EXTERNAL', hidden: false, NOT: { name: { contains: 'كراتين' } } } });
  const wareh = await db.warehouse.findFirst();
  const person = await db.party.findFirst({ where: { role: 'PERSON', hidden: false } }) ?? await db.party.create({ data: { name: 'عهدة اختبار', role: 'PERSON' } });
  const second = mtr.find((x) => x.currency === 'EGP' && x.id !== egp.id);
  const cash = (target, extra, direction = 'out') => ['prepare_cash_entry', { direction, target, treasuryId: egp.id, amount: 11, ...extra }];
  const good = [
    cash('client', { accountId: client.uid }), cash('client', { accountId: client.uid }, 'in'), cash('settlement', {}), cash('custody', { accountId: person.uid }),
    cash('custody', { accountId: person.uid }, 'in'), ...(ext ? [cash('external', { categoryId: ext.uid })] : []), ...(wareh ? [cash('warehouse', { warehouseId: wareh.uid })] : []),
    ...(supplier.currency === 'EGP' ? [['prepare_supplier_payment', { ...args, accountId: supplier.uid, amount: 9 }]] : []),
    ...(second ? [['prepare_treasury_transfer', { fromTreasuryId: egp.id, toTreasuryId: second.id, amount: 6 }]] : []),
  ];
  for (const [tool, a] of good) {
    const p = await call(mcp, tool, a); assert.ok(p.entryId, `${tool} ${a.target}: ${p.error}`);
    const b = await count();
    const done = await j(`/api/claude-entries/${p.entryId}/confirm`, { token: web, body: {} });
    assert.equal(done.status, 200, JSON.stringify(done.data)); assert.equal(await count(), b + 1, tool);
  }
  ok(`${good.length} أنواع حركات تُسجَّل بعد التأكيد`);

  // ---- موظف بصلاحيات محدودة
  const staffName = process.env.STAFF.split(':')[0];
  const staff = await db.user.findUniqueOrThrow({ where: { username: staffName } });
  await db.user.update({ where: { id: staff.id }, data: { admin: false, views: ['ledger', 'entry', 'entry.collect', 'invoices', 'treasury'], ledgerPartyIds: [client.uid], treasuryIds: [egp.id] } });
  const sc = await connect(staffWeb);
  const s = (await form(sc.code)).data.access_token;
  const sn = await names(s);
  assert.ok(sn.includes('prepare_collection') && !sn.includes('prepare_supplier_payment') && !sn.includes('prepare_cash_entry') && !sn.includes('get_report') && !sn.includes('list_vehicle_manifests'));
  const forced = (await rpc(s, 'tools/call', { name: 'get_report', arguments: { report: 'profit_loss' } })).data;
  assert.ok(forced.error || forced.result.isError);
  assert.deepEqual((await call(s, 'list_treasuries')).rows.map((x) => x.id), [egp.id]);
  assert.ok((await call(s, 'get_account_statement', { accountId: client.uid })).error);
  assert.ok((await call(s, 'prepare_collection', args)).error);
  if (second) assert.ok((await call(s, 'prepare_collection', { ...args, treasuryId: second.id })).error);
  for (const tool of ['search_accounts', 'list_invoices', 'list_treasury_movements']) {
    const v = await call(s, tool); assert.ok(!v.error, v.error);
    assert.ok(!v.rows.some((x) => x.account === client.name || x.name === client.name), tool);
  }
  ok('الموظف: أدواته وخزنته فقط، والطرف المخفي لا يظهر');

  const free = await db.party.findFirst({ where: { role: 'CLIENT', hidden: false, currency: 'EGP', uid: { not: client.uid }, linkedPartyId: null, linkedFrom: null } })
    ?? await db.party.create({ data: { name: 'عميل اختبار', role: 'CLIENT' } });
  const sp = await call(s, 'prepare_collection', { ...args, accountId: free.uid });
  assert.ok(sp.entryId, sp.error);
  await db.user.update({ where: { id: staff.id }, data: { views: ['ledger'] } });
  const b = await count();
  assert.equal((await j(`/api/claude-entries/${sp.entryId}/confirm`, { token: staffWeb, body: {} })).status, 403);
  assert.equal(await count(), b);
  assert.ok(!(await names(s)).includes('prepare_collection'));
  await db.user.update({ where: { id: staff.id }, data: { tokenVersion: { increment: 1 } } });
  assert.equal((await rpc(s, 'tools/list')).status, 401);
  ok('سحب الصلاحية أو تغيير كلمة المرور يسري فوراً');
  console.log(`\nPASS ${n}`);
} catch (e) {
  console.error('FAIL', e); process.exitCode = 1;
} finally { await db.$disconnect(); }

function flat(o, acc = {}) {
  if (Array.isArray(o)) o.forEach((x) => flat(x, acc));
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { acc[k] = 1; flat(v, acc); }
  return acc;
}
