"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateEnv = validateEnv;
const WEAK_SECRETS = new Set(['change-me-in-production', 'secret', 'changeme', '']);
function validateEnv(config) {
    const secret = String(config.JWT_SECRET ?? '');
    if (!secret || WEAK_SECRETS.has(secret)) {
        throw new Error('JWT_SECRET is missing or set to a well-known placeholder. ' +
            'Set a strong, unique secret (e.g. `openssl rand -base64 48`).');
    }
    if (secret.length < 32) {
        throw new Error(`JWT_SECRET is too short (${secret.length} chars); use at least 32.`);
    }
    return {
        JWT_SECRET: secret,
        JWT_EXPIRES_IN: String(config.JWT_EXPIRES_IN ?? '1d'),
        JWT_ISSUER: String(config.JWT_ISSUER ?? 'dafater-api'),
        JWT_AUDIENCE: String(config.JWT_AUDIENCE ?? 'dafater-app'),
    };
}
//# sourceMappingURL=env.validation.js.map