/**
 * يتأكد من مفتاح واتساب ويربط التطبيق بالحساب (subscribed_apps). لا يطبع أي مفتاح.
 *   على السيرفر: docker compose exec backend npm run whatsapp:setup
 */
import { WHATSAPP_KEYS, whatsappConfig } from './whatsapp.config';

const ok = (s: string) => console.log(`✓ ${s}`);
const warn = (s: string) => console.log(`! ${s}`);

async function graph(path: string, method = 'GET'): Promise<any> {
  const { graphUrl, accessToken } = whatsappConfig();
  const res = await fetch(`${graphUrl}/${path}`, { method, headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(30_000) })
    .catch(() => { throw new Error('تعذر الاتصال بـ Meta'); });
  const body: any = await res.json().catch(() => ({}));
  if (!res.ok || body.error) {
    const e = body.error ?? {};
    // نص Meta قد يذكر المفتاح، فنكتفي بالأرقام
    const hint = e.code === 190 ? 'المفتاح منتهي أو غير صحيح' : [10, 200].includes(e.code) || e.code === 100 ? 'الصلاحيات ناقصة أو الرقم غير صحيح' : 'خطأ من Meta';
    throw new Error(`${hint} (HTTP ${res.status}، code ${e.code ?? '-'}، subcode ${e.error_subcode ?? '-'})`);
  }
  return body;
}

async function main() {
  const missing = WHATSAPP_KEYS.filter((k) => !(process.env[k] ?? '').trim());
  if (missing.length) throw new Error(`قيم ناقصة في .env: ${missing.join('، ')}`);
  ok('كل القيم موجودة في .env');
  const { phoneNumberId, wabaId, accessToken } = whatsappConfig();

  const phone = await graph(`${encodeURIComponent(phoneNumberId)}?fields=display_phone_number,verified_name`);
  ok(`المفتاح يعمل. الرقم: ${phone.display_phone_number} (${phone.verified_name ?? 'بدون اسم'})`);

  const phones = await graph(`${encodeURIComponent(wabaId)}/phone_numbers?fields=id&limit=100`);
  if (!(phones.data ?? []).some((p: any) => String(p.id) === phoneNumberId)) throw new Error('الرقم لا يتبع حساب واتساب المكتوب في WHATSAPP_WABA_ID');
  ok('الرقم يتبع حساب واتساب المكتوب');

  try {
    const { data } = await graph(`debug_token?input_token=${encodeURIComponent(accessToken)}`);
    const need = ['whatsapp_business_messaging', 'whatsapp_business_management'].filter((s) => !(data?.scopes ?? []).includes(s));
    if (need.length) throw new Error(`scopes:${need.join('، ')}`);
    ok('صلاحيات المفتاح كاملة');
    if (data.expires_at) warn(`المفتاح مؤقت وينتهي في ${new Date(data.expires_at * 1000).toISOString().slice(0, 16)} UTC. استخدم مفتاح System User دائماً`);
    else ok('المفتاح دائم');
  } catch (e: any) {
    if (String(e.message).startsWith('scopes:')) throw new Error(`صلاحيات ناقصة في المفتاح: ${e.message.slice(7)}`);
    warn('لم يتم التأكد من مدة المفتاح. راجعها من إعدادات Meta');
  }

  await graph(`${encodeURIComponent(wabaId)}/subscribed_apps`, 'POST');
  const apps = await graph(`${encodeURIComponent(wabaId)}/subscribed_apps`);
  if (!apps.data?.length) throw new Error('لم يتم ربط التطبيق بحساب واتساب');
  ok(`تم الربط. التطبيقات المربوطة: ${apps.data.map((a: any) => a.whatsapp_business_api_data?.name ?? '-').join('، ')}`);
}

main().catch((e) => {
  console.error(`✗ ${e.message}`);
  process.exitCode = 1;
});
