"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.syncManifestTrips = syncManifestTrips;
exports.syncPairDocs = syncPairDocs;
exports.autoPairManifest = autoPairManifest;
exports.autoPairTrip = autoPairTrip;
exports.copyTripToManifest = copyTripToManifest;
exports.copyManifestToTrip = copyManifestToTrip;
exports.syncTripDocToManifest = syncTripDocToManifest;
exports.propagateManifestEdit = propagateManifestEdit;
exports.propagateDocParty = propagateDocParty;
const doc_link_1 = require("./doc-link");
const manifest_costs_1 = require("./manifest-costs");
async function syncManifestTrips(prisma, manifestId, prev) {
    const m = await prisma.manifest.findUnique({
        where: { id: manifestId },
        select: { invoiceId: true, dealId: true, vehicleSource: true, driverTrips: { select: { id: true, invoiceId: true, dealId: true }, orderBy: { id: 'asc' } } },
    });
    if (!m || m.vehicleSource !== 'OURS' || !m.driverTrips.length)
        return;
    const sameAsPrev = (t) => !!prev && ((prev.invoiceId != null && t.invoiceId === prev.invoiceId) || (prev.dealId != null && t.dealId === prev.dealId));
    if (m.invoiceId == null && m.dealId == null) {
        const ids = m.driverTrips.filter(sameAsPrev).map((t) => t.id);
        if (ids.length)
            await prisma.driverTrip.updateMany({ where: { id: { in: ids } }, data: { invoiceId: null, dealId: null } });
        return;
    }
    const holder = await prisma.driverTrip.findFirst({
        where: m.invoiceId != null ? { invoiceId: m.invoiceId } : { dealId: m.dealId },
        select: { id: true, manifestId: true },
    });
    if (holder) {
        const stale = m.driverTrips.filter((t) => t.id !== holder.id && sameAsPrev(t)).map((t) => t.id);
        if (stale.length)
            await prisma.driverTrip.updateMany({ where: { id: { in: stale } }, data: { invoiceId: null, dealId: null } });
        return;
    }
    const target = m.driverTrips.find((t) => (t.invoiceId == null && t.dealId == null) || sameAsPrev(t)) ?? m.driverTrips[0];
    await prisma.driverTrip.update({ where: { id: target.id }, data: { invoiceId: m.invoiceId, dealId: m.dealId } });
}
async function syncPairDocs(prisma, manifestId, tripId) {
    await syncManifestTrips(prisma, manifestId);
    await syncTripDocToManifest(prisma, tripId);
}
const pairable = (a, b) => !(0, doc_link_1.hasDoc)(a) || !(0, doc_link_1.hasDoc)(b) || (0, doc_link_1.sameDoc)(a, b);
const MAX_DAYS = 60;
const norm = (s) => (s ?? '').replace(/\s+/g, '').trim();
const days = (a, b) => Math.abs(a.getTime() - b.getTime()) / 86_400_000;
function sameVehicle(a, b) {
    const va = norm(a.vehicleNo), vb = norm(b.vehicleNo);
    if (va && vb)
        return va === vb;
    const da = norm(a.driverName), db = norm(b.driverName);
    return !!da && da === db;
}
async function autoPairManifest(prisma, manifestId) {
    const m = await prisma.manifest.findUnique({
        where: { id: manifestId },
        select: { id: true, date: true, clientName: true, vehicleNo: true, driverName: true, vehicleSource: true, invoiceId: true, dealId: true, _count: { select: { driverTrips: true } } },
    });
    if (!m || m.vehicleSource !== 'OURS' || m._count.driverTrips)
        return;
    if (m.invoiceId != null || m.dealId != null) {
        const byDoc = await prisma.driverTrip.findFirst({
            where: { manifestId: null, ...(m.invoiceId != null ? { invoiceId: m.invoiceId } : { dealId: m.dealId }) },
            select: { id: true },
        });
        if (byDoc) {
            await prisma.driverTrip.update({ where: { id: byDoc.id }, data: { manifestId: m.id } });
            await copyTripToManifest(prisma, byDoc.id);
            return;
        }
    }
    if (!m.clientName.trim())
        return;
    const trips = await prisma.driverTrip.findMany({
        where: { manifestId: null, clientName: m.clientName.trim() },
        select: { id: true, departureDate: true, vehicleNo: true, driverName: true, invoiceId: true, dealId: true },
    });
    const best = trips
        .filter((t) => pairable(t, m) && sameVehicle(t, m) && days(t.departureDate, m.date) <= MAX_DAYS)
        .sort((a, b) => days(a.departureDate, m.date) - days(b.departureDate, m.date))[0];
    if (!best)
        return;
    await prisma.driverTrip.update({ where: { id: best.id }, data: { manifestId: m.id } });
    await syncPairDocs(prisma, m.id, best.id);
    await copyTripToManifest(prisma, best.id);
}
async function autoPairTrip(prisma, tripId) {
    const t = await prisma.driverTrip.findUnique({
        where: { id: tripId },
        select: { id: true, manifestId: true, departureDate: true, clientName: true, vehicleNo: true, driverName: true, invoiceId: true, dealId: true },
    });
    if (!t || t.manifestId != null)
        return;
    if (t.invoiceId != null || t.dealId != null) {
        const byDoc = await prisma.manifest.findMany({
            where: { vehicleSource: 'OURS', driverTrips: { none: {} }, ...(t.invoiceId != null ? { invoiceId: t.invoiceId } : { dealId: t.dealId }) },
            select: { id: true, date: true },
        });
        const near = byDoc.sort((a, b) => days(a.date, t.departureDate) - days(b.date, t.departureDate))[0];
        if (near) {
            await prisma.driverTrip.update({ where: { id: t.id }, data: { manifestId: near.id } });
            await copyTripToManifest(prisma, t.id);
            return;
        }
    }
    if (!t.clientName.trim())
        return;
    const manifests = await prisma.manifest.findMany({
        where: { vehicleSource: 'OURS', clientName: t.clientName.trim(), driverTrips: { none: {} } },
        select: { id: true, date: true, vehicleNo: true, driverName: true, invoiceId: true, dealId: true },
    });
    const best = manifests
        .filter((m) => pairable(m, t) && sameVehicle(m, t) && days(m.date, t.departureDate) <= MAX_DAYS)
        .sort((a, b) => days(a.date, t.departureDate) - days(b.date, t.departureDate))[0];
    if (!best)
        return;
    await prisma.driverTrip.update({ where: { id: t.id }, data: { manifestId: best.id } });
    await syncPairDocs(prisma, best.id, t.id);
    await copyTripToManifest(prisma, t.id);
}
const clean = (s) => (s ?? '').trim() || null;
async function copyTripToManifest(prisma, tripId) {
    const t = await prisma.driverTrip.findUnique({
        where: { id: tripId },
        select: { manifestId: true, driverName: true, vehicleNo: true, vehicleLabel: true, trailerNo: true },
    });
    if (!t?.manifestId)
        return;
    const m = await prisma.manifest.findUnique({
        where: { id: t.manifestId },
        select: { driverName: true, driverPhone: true, driverNID: true, vehicleSource: true },
    });
    if (!m || m.vehicleSource !== 'OURS')
        return;
    const name = clean(t.driverName);
    const driverChanged = !!name && norm(name) !== norm(m.driverName);
    const reg = name ? await prisma.driver.findUnique({ where: { name }, select: { phone: true, nationalId: true } }) : null;
    const data = {};
    if (name)
        data.driverName = name;
    if (clean(t.vehicleNo))
        data.vehicleNo = clean(t.vehicleNo);
    if (clean(t.vehicleLabel))
        data.vehicleLabel = clean(t.vehicleLabel);
    if (clean(t.trailerNo))
        data.trailerNo = clean(t.trailerNo);
    if (driverChanged || !clean(m.driverPhone))
        data.driverPhone = clean(reg?.phone) ?? (driverChanged ? null : m.driverPhone);
    if (driverChanged || !clean(m.driverNID))
        data.driverNID = clean(reg?.nationalId) ?? (driverChanged ? null : m.driverNID);
    await prisma.manifest.update({ where: { id: t.manifestId }, data });
}
async function copyManifestToTrip(prisma, manifestId) {
    const m = await prisma.manifest.findUnique({
        where: { id: manifestId },
        select: {
            driverName: true, vehicleNo: true, vehicleLabel: true, trailerNo: true, vehicleSource: true,
            driverTrips: { select: { id: true }, orderBy: { id: 'asc' }, take: 1 },
        },
    });
    const trip = m?.driverTrips[0];
    if (!m || !trip || m.vehicleSource !== 'OURS')
        return;
    const data = {};
    if (clean(m.driverName))
        data.driverName = clean(m.driverName);
    if (clean(m.vehicleNo))
        data.vehicleNo = clean(m.vehicleNo);
    if (clean(m.vehicleLabel))
        data.vehicleLabel = clean(m.vehicleLabel);
    if (clean(m.trailerNo))
        data.trailerNo = clean(m.trailerNo);
    if (Object.keys(data).length)
        await prisma.driverTrip.update({ where: { id: trip.id }, data });
}
async function syncTripDocToManifest(prisma, tripId, prev) {
    const t = await prisma.driverTrip.findUnique({ where: { id: tripId }, select: { id: true, manifestId: true, invoiceId: true, dealId: true } });
    if (!t)
        return;
    if (t.manifestId == null) {
        await autoPairTrip(prisma, t.id);
        return;
    }
    const m = await prisma.manifest.findUnique({ where: { id: t.manifestId }, select: { invoiceId: true, dealId: true, clientName: true, vehicleSource: true } });
    if (!m || m.vehicleSource !== 'OURS')
        return;
    const onPrev = !!prev && ((prev.invoiceId != null && m.invoiceId === prev.invoiceId) || (prev.dealId != null && m.dealId === prev.dealId));
    const mEmpty = m.invoiceId == null && m.dealId == null;
    if (t.invoiceId == null && t.dealId == null) {
        if (onPrev) {
            await prisma.manifest.update({ where: { id: t.manifestId }, data: { invoiceId: null, dealId: null } });
            await propagateManifestEdit(prisma, t.manifestId, m);
            await (0, manifest_costs_1.syncManifestCosts)(prisma, t.manifestId);
            await (0, manifest_costs_1.syncDocCosts)(prisma, m);
        }
        return;
    }
    if ((mEmpty || onPrev) && !(0, doc_link_1.sameDoc)(m, t)) {
        const h = await (0, doc_link_1.docHolders)(prisma, t);
        if (!h || (0, doc_link_1.takenForManifest)(h, { id: t.manifestId, ours: true, hasTrip: true }))
            return;
        await prisma.manifest.update({ where: { id: t.manifestId }, data: { invoiceId: t.invoiceId, dealId: t.dealId } });
        await propagateManifestEdit(prisma, t.manifestId, m);
        await (0, manifest_costs_1.syncManifestCosts)(prisma, t.manifestId);
        if (!mEmpty)
            await (0, manifest_costs_1.syncDocCosts)(prisma, m);
    }
}
async function propagateManifestEdit(prisma, manifestId, prev) {
    const m = await prisma.manifest.findUnique({
        where: { id: manifestId },
        select: { id: true, invoiceId: true, dealId: true, clientName: true, driverTrips: { select: { id: true, delayTxId: true, weightDiffTxId: true } } },
    });
    if (!m)
        return;
    if (m.invoiceId !== prev.invoiceId) {
        await prisma.invoiceCharge.updateMany({
            where: { manifestId: m.id, ...(m.invoiceId != null ? { invoiceId: { not: m.invoiceId } } : {}) },
            data: { manifestId: null },
        });
        if (prev.invoiceId != null) {
            await prisma.transaction.updateMany({
                where: { manifestId: m.id, invoiceId: prev.invoiceId, type: { startsWith: 'مصروف' } },
                data: { invoiceId: m.invoiceId },
            });
        }
    }
    if (m.dealId !== prev.dealId) {
        await prisma.dealCharge.updateMany({
            where: { manifestId: m.id, ...(m.dealId != null ? { dealId: { not: m.dealId } } : {}) },
            data: { manifestId: null },
        });
        if (prev.dealId != null) {
            await prisma.transaction.updateMany({
                where: { manifestId: m.id, dealId: prev.dealId, type: { startsWith: 'مصروف' } },
                data: { dealId: m.dealId },
            });
        }
    }
    const newName = m.clientName.trim();
    if (norm(newName) === norm(prev.clientName))
        return;
    const findClient = (name) => name ? prisma.party.findFirst({ where: { name, role: 'CLIENT' }, select: { id: true } }) : Promise.resolve(null);
    const [oldParty, newParty] = await Promise.all([findClient(prev.clientName.trim()), findClient(newName)]);
    const tripIds = m.driverTrips.map((t) => t.id);
    if (tripIds.length) {
        await prisma.driverTrip.updateMany({
            where: { id: { in: tripIds } },
            data: { clientName: newName, partyId: newParty?.id ?? null },
        });
    }
    if (!oldParty || !newParty || oldParty.id === newParty.id)
        return;
    const tripTxIds = m.driverTrips.flatMap((t) => [t.delayTxId, t.weightDiffTxId]).filter((x) => x != null);
    await prisma.transaction.updateMany({
        where: {
            partyId: oldParty.id,
            OR: [{ manifestId: m.id }, ...(tripTxIds.length ? [{ id: { in: tripTxIds } }] : [])],
        },
        data: { partyId: newParty.id },
    });
}
async function propagateDocParty(prisma, doc, oldPartyId, newPartyId) {
    const [oldParty, newParty] = await Promise.all([
        prisma.party.findUnique({ where: { id: oldPartyId }, select: { id: true, name: true } }),
        prisma.party.findUnique({ where: { id: newPartyId }, select: { id: true, name: true } }),
    ]);
    if (!oldParty || !newParty)
        return;
    const where = doc.invoiceId != null ? { invoiceId: doc.invoiceId } : { dealId: doc.dealId };
    const manifests = await prisma.manifest.findMany({ where, select: { id: true, invoiceId: true, dealId: true, clientName: true } });
    for (const m of manifests) {
        if (norm(m.clientName) !== norm(oldParty.name))
            continue;
        await prisma.manifest.update({ where: { id: m.id }, data: { clientName: newParty.name } });
        await propagateManifestEdit(prisma, m.id, { invoiceId: m.invoiceId, dealId: m.dealId, clientName: m.clientName });
    }
    const trips = await prisma.driverTrip.findMany({ where, select: { id: true, partyId: true, delayTxId: true, weightDiffTxId: true } });
    for (const t of trips) {
        if (t.partyId != null && t.partyId !== oldParty.id)
            continue;
        await prisma.driverTrip.update({ where: { id: t.id }, data: { partyId: newParty.id, clientName: newParty.name } });
        const ids = [t.delayTxId, t.weightDiffTxId].filter((x) => x != null);
        if (ids.length)
            await prisma.transaction.updateMany({ where: { id: { in: ids }, partyId: oldParty.id }, data: { partyId: newParty.id } });
    }
}
//# sourceMappingURL=manifest-trip-sync.js.map