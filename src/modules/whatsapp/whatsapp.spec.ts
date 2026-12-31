import { strict as assert } from 'node:assert';
import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import { normalizePhone } from './phone';
import { parseWebhook, validSignature } from './receive/webhook-payload';

const wrap = (value: any, field = 'messages') => ({
  object: 'whatsapp_business_account',
  entry: [{ id: 'W', changes: [{ field, value: { metadata: { phone_number_id: 'P' }, ...value } }] }],
});
const base = { from: '201012345678', from_user_id: 'EG.1', id: 'wamid.1', timestamp: '1798700000' };

test('التوقيع: الصحيح يُقبل، والخاطئ والناقص والمعدّل يُرفض', () => {
  const raw = Buffer.from('{"a":"تجربة"}');
  const good = `sha256=${createHmac('sha256', 's').update(raw).digest('hex')}`;
  assert.equal(validSignature(raw, good, 's'), true);
  assert.equal(validSignature(raw, good, 'other'), false);
  assert.equal(validSignature(Buffer.from('{"a":"x"}'), good, 's'), false);
  for (const h of [undefined, '', 'sha256=', 'sha256=00', good.slice(7)]) assert.equal(validSignature(raw, h, 's'), false);
  assert.equal(validSignature(raw, `sha256=${createHmac('sha256', '').update(raw).digest('hex')}`, ''), false);
  assert.equal(validSignature(undefined, good, 's'), false);
});

test('رسالتان في طلب واحد بترتيبهما، وإشعارات الحالة لا تدخل', () => {
  const out = parseWebhook(wrap({
    contacts: [{ wa_id: '201012345678', profile: { name: 'محمد' } }],
    messages: [{ ...base, type: 'text', text: { body: 'فريدا 50' } }, { ...base, id: 'wamid.2', type: 'text', text: { body: 'تمام' }, context: { id: 'wamid.1' } }],
    statuses: [{ id: 'wamid.9', status: 'read' }],
  }));
  assert.deepEqual(out.map((m) => [m.waMessageId, m.text, m.replyToWaId]), [['wamid.1', 'فريدا 50', null], ['wamid.2', 'تمام', 'wamid.1']]);
  assert.equal(out[0].profileName, 'محمد');
  assert.equal(out[0].sentAt.getTime(), 1798700000000);
  assert.equal(parseWebhook(wrap({ statuses: [{ id: 'x' }] })).length, 0);
  assert.equal(parseWebhook(wrap({ messages: [base] }, 'smb_message_echoes')).length, 0);
});

test('صورة بتعليق، وملف باسمه، وصوت بدون نص', () => {
  const [img, doc, voice] = parseWebhook(wrap({ messages: [
    { ...base, type: 'image', image: { id: 'M1', mime_type: 'image/jpeg', caption: 'وارد اليوم' } },
    { ...base, id: 'b', type: 'document', document: { id: 'M2', filename: 'كشف.pdf', mime_type: 'application/pdf' } },
    { ...base, id: 'c', type: 'audio', audio: { id: 'M3', mime_type: 'audio/ogg; codecs=opus', voice: true } },
  ] }));
  assert.deepEqual([img.text, img.mediaId, img.mediaMime], ['وارد اليوم', 'M1', 'image/jpeg']);
  assert.deepEqual([doc.mediaName, doc.mediaId], ['كشف.pdf', 'M2']);
  assert.deepEqual([voice.text, voice.mediaId], [null, 'M3']);
});

test('تعديل الرسالة وحذفها يشيران إلى الأصلية', () => {
  const [edit, revoke, like] = parseWebhook(wrap({ messages: [
    { ...base, id: 'e', type: 'edit', edit: { original_message_id: 'wamid.1', message: { type: 'text', text: { body: '60 مش 50' } } } },
    { ...base, id: 'r', type: 'revoke', revoke: { original_message_id: 'wamid.1' } },
    { ...base, id: 'k', type: 'reaction', reaction: { message_id: 'wamid.1', emoji: '👍' } },
  ] }));
  assert.deepEqual([edit.type, edit.text, edit.replyToWaId], ['edit', '60 مش 50', 'wamid.1']);
  assert.deepEqual([revoke.type, revoke.text, revoke.replyToWaId], ['revoke', null, 'wamid.1']);
  assert.deepEqual([like.text, like.replyToWaId], ['👍', 'wamid.1']);
});

test('رسالة بدون رقم، ونوع غير معروف، ومحتوى غير صالح لا توقف الاستقبال', () => {
  const [m] = parseWebhook(wrap({ messages: [{ id: 'z', from_user_id: 'EG.7', type: 'text', text: { body: 'a\u0000b' } }] }));
  assert.deepEqual([m.phone, m.waUserId, m.text, m.payload.text.body], [null, 'EG.7', 'ab', 'ab']);
  assert.equal(parseWebhook(wrap({ messages: [{ ...base, type: 'jump' }, null, { type: 'text' }] })).length, 1);
  for (const x of [null, {}, [], 'x', { object: 'page', entry: [] }, { object: 'whatsapp_business_account', entry: [null, { changes: [null] }] }]) {
    assert.deepEqual(parseWebhook(x), []);
  }
});

test('توحيد رقم الهاتف', () => {
  for (const p of ['01012345678', '٠١٠١٢٣٤٥٦٧٨', '+20 101 234 5678', '00201012345678', '201012345678']) assert.equal(normalizePhone(p), '201012345678');
  assert.equal(normalizePhone('+971501234567'), '971501234567');
  for (const p of ['', null, '0101234', '20101234567', '0225551234', 'abc']) assert.equal(normalizePhone(p), null);
});
