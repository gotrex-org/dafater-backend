"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeSearch = normalizeSearch;
exports.searchMatcher = searchMatcher;
exports.numberForms = numberForms;
function normalizeSearch(s) {
    return String(s ?? '')
        .toLowerCase()
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .replace(/[ً-ْٰـ]/g, '')
        .replace(/(\d)[,٬،](?=\d)/g, '$1')
        .replace(/٫/g, '.');
}
function searchMatcher(search) {
    const words = normalizeSearch(search).split(/\s+/).filter(Boolean);
    if (!words.length)
        return null;
    return (fields) => {
        const hay = normalizeSearch(fields.filter((f) => f != null && f !== '').join(' | '));
        return words.every((w) => hay.includes(w));
    };
}
function numberForms(n) {
    if (!n)
        return [];
    const r = Math.round(n * 100) / 100;
    return [String(r), r.toFixed(2)];
}
//# sourceMappingURL=text-search.js.map