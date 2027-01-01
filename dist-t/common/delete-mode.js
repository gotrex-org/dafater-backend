"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseDeleteMode = parseDeleteMode;
exports.deleteConflict = deleteConflict;
function parseDeleteMode(cascade, archive) {
    if (archive === 'true')
        return 'archive';
    if (cascade === 'true')
        return 'cascade';
    return 'strict';
}
function deleteConflict(what, related, canCascade) {
    return {
        message: canCascade
            ? `${what} مرتبط بـ ${related} حركة/سجل.`
            : `${what} مستعمل في ${related} فاتورة/صفقة فعلية، فمش ممكن يتمسح هو ومعاملاته — لأن ده معناه تعديل فواتير موجودة.`,
        related,
        canCascade,
        canArchive: true,
    };
}
//# sourceMappingURL=delete-mode.js.map