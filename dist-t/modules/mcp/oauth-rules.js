"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.secret = exports.sha256 = void 0;
exports.redirectAllowed = redirectAllowed;
exports.pkceMatches = pkceMatches;
exports.mcpAllowed = mcpAllowed;
const crypto_1 = require("crypto");
const resolve_watchers_1 = require("../push/resolve-watchers");
const mcp_config_1 = require("./mcp.config");
const CLAUDE_CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
function redirectAllowed(uri) {
    if (typeof uri !== 'string')
        return false;
    if (uri === CLAUDE_CALLBACK)
        return true;
    return /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}\/callback$/.test(uri);
}
const sha256 = (v) => (0, crypto_1.createHash)('sha256').update(v).digest('hex');
exports.sha256 = sha256;
const secret = () => (0, crypto_1.randomBytes)(32).toString('base64url');
exports.secret = secret;
function pkceMatches(verifier, challenge) {
    if (typeof verifier !== 'string' || !/^[A-Za-z0-9\-._~]{43,128}$/.test(verifier))
        return false;
    const a = (0, crypto_1.createHash)('sha256').update(verifier).digest('base64url');
    return a.length === challenge.length && (0, crypto_1.timingSafeEqual)(Buffer.from(a), Buffer.from(challenge));
}
function mcpAllowed(userId, users, list = mcp_config_1.MCP_USERS) {
    const user = users.find((u) => u.id === userId);
    if (!user || user.role !== 'STAFF')
        return false;
    const name = (0, resolve_watchers_1.normName)(user.name);
    return list.some((n) => (0, resolve_watchers_1.normName)(n) === name) && users.filter((u) => (0, resolve_watchers_1.normName)(u.name) === name).length === 1;
}
//# sourceMappingURL=oauth-rules.js.map