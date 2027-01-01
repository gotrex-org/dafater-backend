"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateAtDate = rateAtDate;
exports.computeUsdFifo = computeUsdFifo;
function rateAtDate(rates, date) {
    if (!rates.length)
        return null;
    let found = rates[0].rate;
    for (const r of rates) {
        if (r.date.getTime() > date.getTime())
            break;
        found = r.rate;
    }
    return found;
}
const EPS = 1e-9;
function debitRate(t) {
    if (t.agentRate && t.agentRate > 0)
        return t.agentRate;
    if (t.exchangeRate > 0)
        return t.exchangeRate;
    if (t.cashOut > 0 && t.debit > 0 && Math.abs(t.cashOut / t.debit - 1) > EPS)
        return t.cashOut / t.debit;
    return null;
}
function computeUsdFifo(parties, txs, agentRates = []) {
    const rates = agentRates
        .filter((r) => r.rate > 0)
        .sort((a, b) => a.date.getTime() - b.date.getTime());
    const globalLastRate = rates.length ? rates[rates.length - 1].rate : 0;
    const rateAt = (date) => rateAtDate(rates, date);
    const earliestRate = rates.length ? rates[0].rate : null;
    const byTx = new Map();
    const byInvoice = new Map();
    const byParty = new Map();
    const txsByParty = new Map();
    for (const t of txs) {
        if (!txsByParty.has(t.partyId))
            txsByParty.set(t.partyId, []);
        txsByParty.get(t.partyId).push(t);
    }
    for (const p of parties) {
        const list = (txsByParty.get(p.id) ?? []).slice().sort((a, b) => a.date.getTime() - b.date.getTime() || a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id);
        let lastRate = 0;
        for (const t of list) {
            if (t.debit > 0) {
                const r = debitRate(t);
                if (r)
                    lastRate = r;
            }
        }
        if (!lastRate)
            lastRate = globalLastRate;
        const supply = [];
        const demand = [];
        const opening = Number(p.opening) || 0;
        if (opening > 0)
            supply.push({ txId: null, left: opening, rate: earliestRate });
        if (opening < 0)
            demand.push({ txId: null, usd: -opening });
        let usdBalance = opening;
        for (const t of list) {
            const d = Number(t.debit) || 0;
            const c = Number(t.credit) || 0;
            usdBalance += d - c;
            if (d > 0) {
                const rate = debitRate(t) ?? rateAt(t.date);
                supply.push({ txId: t.id, left: d, rate });
                const r = rate ?? lastRate;
                byTx.set(t.id, { usd: d, egp: d * r, pricedUsd: rate ? d : 0, unpricedUsd: 0, rate: rate ?? 0, side: 'debit' });
            }
            if (c > 0)
                demand.push({ txId: t.id, usd: c });
        }
        let si = 0;
        let unpricedTotal = 0;
        for (const dm of demand) {
            let remaining = dm.usd;
            let egp = 0;
            let priced = 0;
            while (remaining > EPS && si < supply.length) {
                const s = supply[si];
                const take = Math.min(remaining, s.left);
                egp += take * (s.rate ?? lastRate);
                priced += take;
                s.left -= take;
                remaining -= take;
                if (s.left <= EPS)
                    si++;
            }
            const unpriced = remaining > EPS ? remaining : 0;
            unpricedTotal += unpriced;
            if (dm.txId != null) {
                byTx.set(dm.txId, {
                    usd: dm.usd, egp, pricedUsd: priced, unpricedUsd: unpriced,
                    rate: priced > EPS ? egp / priced : 0, side: 'credit',
                });
            }
        }
        let leftoverEgp = 0;
        for (let i = si; i < supply.length; i++)
            leftoverEgp += supply[i].left * (supply[i].rate ?? lastRate);
        byParty.set(p.id, {
            usdBalance,
            egpBalance: leftoverEgp - unpricedTotal * lastRate,
            unpricedUsd: unpricedTotal,
            lastRate,
            openingRate: earliestRate ?? lastRate,
        });
        for (const t of list) {
            if (t.invoiceId == null)
                continue;
            const r = byTx.get(t.id);
            if (!r)
                continue;
            if (t.cashIn > 0 || t.cashOut > 0)
                continue;
            const acc = byInvoice.get(t.invoiceId) ?? { usd: 0, egp: 0, pricedUsd: 0, unpricedUsd: 0, rate: 0 };
            acc.usd += r.usd;
            acc.egp += r.egp;
            acc.pricedUsd += r.pricedUsd;
            acc.unpricedUsd += r.unpricedUsd;
            acc.rate = acc.pricedUsd > EPS ? acc.egp / acc.pricedUsd : 0;
            byInvoice.set(t.invoiceId, acc);
        }
    }
    return { byTx, byInvoice, byParty };
}
//# sourceMappingURL=usd-fifo.js.map