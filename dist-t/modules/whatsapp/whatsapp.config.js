"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isWhatsAppConfigured = exports.whatsappConfig = exports.WHATSAPP_KEYS = exports.GRAPH_URL = void 0;
exports.GRAPH_URL = 'https://graph.facebook.com/v26.0';
exports.WHATSAPP_KEYS = [
    'WHATSAPP_APP_SECRET', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_WABA_ID', 'WHATSAPP_VERIFY_TOKEN',
];
const read = (key) => (process.env[key] ?? '').trim();
const whatsappConfig = () => ({
    appSecret: read('WHATSAPP_APP_SECRET'),
    accessToken: read('WHATSAPP_ACCESS_TOKEN'),
    phoneNumberId: read('WHATSAPP_PHONE_NUMBER_ID'),
    wabaId: read('WHATSAPP_WABA_ID'),
    verifyToken: read('WHATSAPP_VERIFY_TOKEN'),
    graphUrl: (process.env.WHATSAPP_GRAPH_URL ?? '').trim() || exports.GRAPH_URL,
});
exports.whatsappConfig = whatsappConfig;
const isWhatsAppConfigured = () => exports.WHATSAPP_KEYS.every((k) => !!read(k));
exports.isWhatsAppConfigured = isWhatsAppConfigured;
//# sourceMappingURL=whatsapp.config.js.map