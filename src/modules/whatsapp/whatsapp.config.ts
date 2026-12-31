/** إعدادات واتساب من البيئة. كلها اختيارية: بدونها البرنامج يعمل والربط متوقف. */
export const GRAPH_URL = 'https://graph.facebook.com/v26.0';

export const WHATSAPP_KEYS = [
  'WHATSAPP_APP_SECRET', 'WHATSAPP_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_WABA_ID', 'WHATSAPP_VERIFY_TOKEN',
] as const;

const read = (key: (typeof WHATSAPP_KEYS)[number]) => (process.env[key] ?? '').trim();

export const whatsappConfig = () => ({
  appSecret: read('WHATSAPP_APP_SECRET'),
  accessToken: read('WHATSAPP_ACCESS_TOKEN'),
  phoneNumberId: read('WHATSAPP_PHONE_NUMBER_ID'),
  wabaId: read('WHATSAPP_WABA_ID'),
  verifyToken: read('WHATSAPP_VERIFY_TOKEN'),
  // للاختبار فقط: خادم بديل عن Meta
  graphUrl: (process.env.WHATSAPP_GRAPH_URL ?? '').trim() || GRAPH_URL,
});

export const isWhatsAppConfigured = () => WHATSAPP_KEYS.every((k) => !!read(k));
