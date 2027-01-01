"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ENTRY_MS = exports.REFRESH_MS = exports.ACCESS_MS = exports.CODE_MS = exports.resourceUrl = exports.webUrl = exports.publicUrl = exports.MCP_USERS = void 0;
exports.MCP_USERS = ['مازن عامر','موظف'];
const origin = (v, d) => (v || d).replace(/\/+$/, '');
const publicUrl = () => origin(process.env.MCP_PUBLIC_URL, 'https://abo-shama.com');
exports.publicUrl = publicUrl;
const webUrl = () => origin(process.env.MCP_WEB_URL, (0, exports.publicUrl)());
exports.webUrl = webUrl;
const resourceUrl = () => `${(0, exports.publicUrl)()}/api/mcp`;
exports.resourceUrl = resourceUrl;
exports.CODE_MS = 5 * 60_000;
exports.ACCESS_MS = 60 * 60_000;
exports.REFRESH_MS = 30 * 24 * 3_600_000;
exports.ENTRY_MS = 24 * 3_600_000;
//# sourceMappingURL=mcp.config.js.map