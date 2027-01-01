"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.safeEqual = safeEqual;
exports.validSignature = validSignature;
exports.parseWebhook = parseWebhook;
const crypto_1 = require("crypto");
function safeEqual(a, b) {
    const h = (s) => (0, crypto_1.createHash)('sha256').update(s).digest();
    return (0, crypto_1.timingSafeEqual)(h(a), h(b));
}
function validSignature(raw, header, secret) {
    if (!raw || !secret || typeof header !== 'string' || !header.startsWith('sha256='))
        return false;
    return safeEqual(header.slice(7).toLowerCase(), (0, crypto_1.createHmac)('sha256', secret).update(raw).digest('hex'));
}
const MEDIA_TYPES = ['image', 'audio', 'video', 'document', 'sticker'];
const list = (v) => (Array.isArray(v) ? v : []);
const str = (v) => (typeof v === 'string' && v ? v : null);
function clean(v) {
    if (typeof v === 'string')
        return v.replace(/\u0000/g, '');
    if (Array.isArray(v))
        return v.map(clean);
    if (v && typeof v === 'object')
        return Object.fromEntries(Object.entries(v).map(([k, x]) => [clean(k), clean(x)]));
    return v;
}
function textOf(m) {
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
function parseWebhook(body) {
    const out = [];
    if (body?.object !== 'whatsapp_business_account')
        return out;
    for (const entry of list(body.entry)) {
        for (const change of list(entry?.changes)) {
            if (change?.field !== 'messages')
                continue;
            const value = change.value ?? {};
            const contacts = list(value.contacts);
            for (const rawMessage of list(value.messages)) {
                const m = clean(rawMessage);
                const id = str(m?.id);
                if (!id)
                    continue;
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
//# sourceMappingURL=webhook-payload.js.map