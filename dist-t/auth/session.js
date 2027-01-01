"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SESSION_TOUCH_MS = exports.SESSION_MAX_MS = exports.SESSION_IDLE_MS = void 0;
const num = (v, d) => (v && Number(v) > 0 ? Number(v) : d);
exports.SESSION_IDLE_MS = num(process.env.SESSION_IDLE_MINUTES, 30) * 60_000;
exports.SESSION_MAX_MS = num(process.env.SESSION_MAX_HOURS, 12) * 3_600_000;
exports.SESSION_TOUCH_MS = 30_000;
//# sourceMappingURL=session.js.map