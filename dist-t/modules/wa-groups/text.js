"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.round3 = exports.latinDigits = exports.norm = void 0;
exports.intlPhone = intlPhone;
const resolve_watchers_1 = require("../push/resolve-watchers");
const norm = (s) => (0, resolve_watchers_1.normName)(s ?? '').toLowerCase();
exports.norm = norm;
const latinDigits = (s) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
exports.latinDigits = latinDigits;
function intlPhone(s) {
    const d = (0, exports.latinDigits)(s).replace(/\D/g, '').replace(/^00/, '').replace(/^(?:20)?0?(1[0125]\d{8})$/, '20$1');
    return /^[1-9]\d{9,14}$/.test(d) ? d : null;
}
const round3 = (n) => Math.round(n * 1000) / 1000;
exports.round3 = round3;
//# sourceMappingURL=text.js.map