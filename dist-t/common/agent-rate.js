"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.agentRates = agentRates;
exports.requireAgentRate = requireAgentRate;
exports.repriceAgentRows = repriceAgentRows;
const common_1 = require("@nestjs/common");
const usd_fifo_1 = require("./usd-fifo");
async function agentRates(db) {
    const rows = await db.dollarAgentTx.findMany({
        where: { type: 'USD_OUT', exchangeRate: { gt: 0 } },
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        select: { date: true, exchangeRate: true },
    });
    return rows.map((r) => ({ date: r.date, rate: r.exchangeRate }));
}
async function requireAgentRate(db, date) {
    const rate = (0, usd_fifo_1.rateAtDate)(await agentRates(db), date);
    if (!rate)
        throw new common_1.BadRequestException('لا يوجد سعر صرف من الوكيل حتى الآن. سجّل توريد دولار من الوكيل أولاً');
    return rate;
}
async function repriceAgentRows(db) {
    const rates = await agentRates(db);
    if (!rates.length)
        return;
    const rows = await db.transaction.findMany({
        where: { agentPriced: true },
        select: {
            id: true, type: true, date: true, groupId: true, clearanceAgentId: true,
            debit: true, credit: true, cashOut: true,
            treasury: { select: { currency: true } },
        },
    });
    for (const t of rows) {
        const rate = (0, usd_fifo_1.rateAtDate)(rates, t.date);
        if (!rate)
            continue;
        const toUsd = t.treasury?.currency === 'USD';
        const data = { exchangeRate: rate };
        if (t.type === 'تحويل عملة') {
            data.cashIn2 = toUsd ? t.cashOut * rate : t.cashOut / rate;
        }
        else if (t.clearanceAgentId != null) {
            if (t.groupId)
                data.cashOut = toUsd ? t.debit / rate : t.debit * rate;
            else
                data.debit = toUsd ? t.cashOut * rate : t.cashOut / rate;
        }
        else if (t.credit > 0) {
            data.cashIn = t.credit / rate;
        }
        else {
            data.cashOut = t.debit / rate;
        }
        await db.transaction.update({ where: { id: t.id }, data });
    }
}
//# sourceMappingURL=agent-rate.js.map