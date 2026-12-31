import { createHash, createHmac, timingSafeEqual } from 'crypto';

/** مقارنة بوقت ثابت مهما كان الطول. */
export function safeEqual(a: string, b: string): boolean {
  const h = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
}

/** X-Hub-Signature-256 = HMAC-SHA256 للطلب كما وصل، بمفتاح التطبيق. */
export function validSignature(raw: Buffer | undefined, header: unknown, secret: string): boolean {
  if (!raw || !secret || typeof header !== 'string' || !header.startsWith('sha256=')) return false;
  return safeEqual(header.slice(7).toLowerCase(), createHmac('sha256', secret).update(raw).digest('hex'));
}

export interface IncomingMessage {
  phoneNumberId: string | null;
  waMessageId: string;
  phone: string | null;
  waUserId: string | null;
  profileName: string | null;
  type: string;
  text: string | null;
  sentAt: Date;
  replyToWaId: string | null;
  mediaId: string | null;
  mediaMime: string | null;
  mediaName: string | null;
  payload: any;
}

const MEDIA_TYPES = ['image', 'audio', 'video', 'document', 'sticker'];
const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

/** PostgreSQL يرفض \u0000، ورسالة واحدة بها كانت ستوقف الطلب كله كل مرة. */
function clean(v: any): any {
  if (typeof v === 'string') return v.replace(/\u0000/g, '');
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [clean(k), clean(x)]));
  return v;
}

function textOf(m: any): string | null {
  switch (m?.type) {
    case 'text': return str(m.text?.body);
    case 'reaction': return str(m.reaction?.emoji);
    case 'button': return str(m.button?.text);
    case 'interactive': return str(m.interactive?.button_reply?.title) ?? str(m.interactive?.list_reply?.title);
    case 'location':
      return [m.location?.name, m.location?.address, `${m.location?.latitude}, ${m.location?.longitude}`].filter(Boolean).join('\n');
    case 'contacts':
      return list(m.contacts).map((c) => [c?.name?.formatted_name, ...list(c?.phones).map((p) => p?.phone)].filter(Boolean).join(': ')).join('\n') || null;
    default: return str(m?.[m?.type]?.caption);
  }
}

/**
 * كل رسائل الطلب بالترتيب. إشعارات الحالة (statuses) لا تدخل. تعديل المرسل لرسالته أو
 * حذفها يصل كرسالة مستقلة (edit / revoke) تشير إلى الأصلية، فلا يضيع ما كُتب أولاً.
 */
export function parseWebhook(body: any): IncomingMessage[] {
  const out: IncomingMessage[] = [];
  if (body?.object !== 'whatsapp_business_account') return out;
  for (const entry of list(body.entry)) {
    for (const change of list(entry?.changes)) {
      if (change?.field !== 'messages') continue;
      const value = change.value ?? {};
      const contacts = list(value.contacts);
      for (const rawMessage of list(value.messages)) {
        const m = clean(rawMessage);
        const id = str(m?.id);
        if (!id) continue;
        const type = str(m.type) ?? 'unknown';
        const content = type === 'edit' && m.edit?.message ? m.edit.message : m;
        const media = MEDIA_TYPES.includes(content.type) ? content[content.type] : null;
        const phone = str(m.from);
        const waUserId = str(m.from_user_id);
        const contact = contacts.find((c) => (phone && c?.wa_id === phone) || (waUserId && c?.user_id === waUserId))
          ?? (contacts.length === 1 ? contacts[0] : null);
        const seconds = Number(m.timestamp);
        out.push({
          phoneNumberId: str(value.metadata?.phone_number_id),
          waMessageId: id,
          phone,
          waUserId,
          profileName: str(clean(contact?.profile?.name)),
          type,
          text: textOf(content),
          sentAt: seconds > 0 && seconds < 1e11 ? new Date(seconds * 1000) : new Date(),
          replyToWaId: str(m[type]?.original_message_id) ?? str(m.reaction?.message_id) ?? str(m.context?.id),
          mediaId: str(media?.id),
          mediaMime: str(media?.mime_type),
          mediaName: str(media?.filename),
          payload: m,
        });
      }
    }
  }
  return out;
}
