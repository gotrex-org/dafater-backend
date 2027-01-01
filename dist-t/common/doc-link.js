"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.hasDoc = exports.sameDoc = exports.HOLDERS = void 0;
exports.takenForManifest = takenForManifest;
exports.takenForTrip = takenForTrip;
exports.docHolders = docHolders;
exports.HOLDERS = {
    manifests: { select: { id: true, no: true, vehicleSource: true, _count: { select: { driverTrips: true } } }, orderBy: { id: 'asc' } },
    driverTrip: { select: { id: true, driverName: true, manifestId: true, manifest: { select: { no: true } } } },
};
const byManifest = (no) => `كشف العربية رقم ${no}`;
const byTrip = (name) => `رحلة السائق ${name}`;
function takenForManifest(h, me) {
    const other = h.manifests.find((m) => m.id !== me.id);
    if (other)
        return byManifest(other.no);
    const t = h.driverTrip;
    if (!t || (me.id != null && t.manifestId === me.id))
        return null;
    if (t.manifest)
        return byManifest(t.manifest.no);
    return me.ours && !me.hasTrip ? null : byTrip(t.driverName);
}
function takenForTrip(h, me) {
    if (h.driverTrip && h.driverTrip.id !== me.id)
        return byTrip(h.driverTrip.driverName);
    const other = h.manifests.find((m) => m.id !== me.manifestId);
    if (!other)
        return null;
    const canPair = me.manifestId == null && h.manifests.length === 1 && other.vehicleSource === 'OURS' && !other._count.driverTrips;
    return canPair ? null : byManifest(other.no);
}
async function docHolders(db, doc) {
    if (doc.invoiceId != null)
        return db.invoice.findUnique({ where: { id: doc.invoiceId }, select: exports.HOLDERS });
    if (doc.dealId != null)
        return db.deal.findUnique({ where: { id: doc.dealId }, select: exports.HOLDERS });
    return null;
}
const sameDoc = (a, b) => (a.invoiceId ?? null) === (b.invoiceId ?? null) && (a.dealId ?? null) === (b.dealId ?? null);
exports.sameDoc = sameDoc;
const hasDoc = (d) => d.invoiceId != null || d.dealId != null;
exports.hasDoc = hasDoc;
//# sourceMappingURL=doc-link.js.map