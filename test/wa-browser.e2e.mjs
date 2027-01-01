// قارئ واتساب ويب على صفحة مقلّدة بمتصفح حقيقي. DISPLAY و WA_BROWSER_PATH مطلوبان
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const html = readFileSync(new URL('./wa-page.html', import.meta.url));
const web = createServer((_, r) => { r.setHeader('content-type', 'text/html'); r.end(html); });
await new Promise((r) => web.listen(0, r));
process.env.WA_WEB_URL = `http://127.0.0.1:${web.address().port}/`;
process.env.WA_PROFILE_DIR = `/tmp/wa-profile-${process.pid}`;
const { RealBrowser } = createRequire(import.meta.url)('../dist/modules/wa-groups/link/wa-browser');
const b = new RealBrowser();
const until = async (s, at) => { for (let i = 0; i < 60; i++) { const x = await s.state(); if (x.at === at) return x; await new Promise((r) => setTimeout(r, 200)); } throw new Error(`لم يصل إلى ${at}`); };
try {
  assert.ok(b.configured);
  let s = await b.open();
  assert.equal((await until(s, 'qr')).qr, 'QR-TEXT');
  await until(s, 'in');
  assert.equal(await s.phone(), '201001112223');
  console.log('ok الكود ثم الدخول والرقم');
  assert.deepEqual(await s.find('مخزن'), { status: 'NOT_FOUND', similar: ['مخزن الرئيسي', 'مخزن الرئيسي القديم'] });
  assert.deepEqual(await s.find('غير موجود'), { status: 'NOT_FOUND', similar: [] });
  assert.deepEqual(await s.page.evaluate(() => window.opened), []);
  assert.equal((await s.find('محمد')).status, 'NOT_GROUP');
  assert.equal((await s.find('مخزن  الرئيسى')).status, 'FOUND');
  console.log('ok اسم ناقص لا يفتح شيئاً، والشخص ليس جروباً، والجروب يُفتح');
  const from = new Date('2026-12-30T07:00:00Z'); // 9 صباحاً في القاهرة = الرسالة 6
  const all = await s.read(from, new Set());
  assert.equal(all[0].waId, 'M6');
  assert.equal(all.length, 53); // 6..59 بدون إشعار النظام
  assert.ok(all.every((m, i) => !i || Number(m.waId.slice(1)) > Number(all[i - 1].waId.slice(1))));
  assert.deepEqual([all[0].text, all[0].sender], ['نزل 6 👍', 'سيد']);
  const by = (id) => all.find((m) => m.waId === id);
  assert.deepEqual([by('M58').type, by('M58').file.mime, by('M58').file.data.subarray(1, 4).toString()], ['image', 'image/png', 'PNG']);
  assert.deepEqual([by('M57').type, by('M57').fileName, by('M57').file.mime, by('M57').file.data.toString()], ['document', 'فاتورة.pdf', 'application/pdf', '%PDF-1']);
  assert.equal(by('M56').revoked, true);
  console.log('ok كل الرسائل بترتيبها، والصورة والملف والمحذوفة');
  await s.find('مخزن الرئيسي');
  const again = await s.read(from, new Set(all.map((m) => m.waId)));
  assert.ok(again.length < 40 && again.every((m) => !m.file));
  assert.deepEqual(await s.page.evaluate(() => [window.opened, window.typed]), [['محمد', 'مخزن الرئيسي', 'مخزن الرئيسي'], []]);
  console.log('ok المرة التالية تتوقف عند المحفوظ، ولم يُفتح غير المطلوب، ولم يُكتب شيء في المحادثة');
  await s.close();
  s = await b.open(); await until(s, 'in'); await s.close();
  await b.forget();
  s = await b.open(); await until(s, 'qr');
  for (const hash of ['', '#cells']) {
    await s.page.evaluate((h) => { localStorage.clear(); location.hash = h; }, hash); await s.page.reload(); await until(s, 'qr');
    await s.usePhone('201001112223');
    assert.equal((await until(s, 'code')).code, 'AB12CD3E');
    await until(s, 'in');
  }
  await s.close();
  console.log('ok الربط برقم الموبايل: الكود يظهر ثم الدخول');
  console.log('ok الجلسة تبقى بعد الإغلاق، والفصل يمسحها');
} catch (e) { console.error(e); process.exitCode = 1; } finally { await b.forget().catch(() => {}); web.close(); process.exit(); }
