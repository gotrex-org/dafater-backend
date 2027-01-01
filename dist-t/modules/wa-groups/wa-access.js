"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.linksWa = void 0;
const LINKERS = ['مازن عامر'];
const linksWa = (u) => u.role !== 'CUSTOMER' && (!!u.isPrimary || (!!u.views?.includes('whatsapp') && LINKERS.includes(u.name.replace(/\s+/g, ' ').trim())));
exports.linksWa = linksWa;
//# sourceMappingURL=wa-access.js.map