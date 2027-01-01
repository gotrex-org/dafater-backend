export declare const GRAPH_URL = "https://graph.facebook.com/v26.0";
export declare const WHATSAPP_KEYS: readonly ["WHATSAPP_APP_SECRET", "WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_WABA_ID", "WHATSAPP_VERIFY_TOKEN"];
export declare const whatsappConfig: () => {
    appSecret: string;
    accessToken: string;
    phoneNumberId: string;
    wabaId: string;
    verifyToken: string;
    graphUrl: string;
};
export declare const isWhatsAppConfigured: () => boolean;
