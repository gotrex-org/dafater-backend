"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SettlementLedgerRepository = exports.LEDGER_TYPES = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
exports.LEDGER_TYPES = {
    capital: 'رأس مال تصفية',
    payment: 'سحب تصفية',
    due: 'مستحق تصفية',
    share: 'نصيب تصفية',
};
const keyOf = (r) => r.partnerItemId ? `i${r.partnerItemId}`
    : r.partnerCapitalId ? `c${r.partnerCapitalId}`
        : r.partnerVehicleId ? `v${r.partnerVehicleId}`
            : r.partnerTruckId ? `t${r.partnerTruckId}:${r.partnerTruckSaleId}`
                : r.partnerManifestId ? `m${r.partnerManifestId}`
                    : `p${r.partnerPaymentId}`;
const LINKED = {
    OR: [
        { partnerItemId: { not: null } }, { partnerCapitalId: { not: null } },
        { partnerPaymentId: { not: null } }, { partnerVehicleId: { not: null } },
        { partnerTruckId: { not: null } }, { partnerManifestId: { not: null } },
    ],
};
let SettlementLedgerRepository = class SettlementLedgerRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async egpTreasuryId(uid) {
        const t = await this.prisma.treasuryAccount.findUnique({ where: { uid }, select: { id: true, currency: true } });
        if (!t)
            throw new common_1.NotFoundException('الخزنة غير موجودة');
        if (t.currency !== 'EGP')
            throw new common_1.BadRequestException('اختر خزنة بالجنيه');
        return t.id;
    }
    createCapitalMovement(data) {
        return this.prisma.partnerCapitalMovement.create({ data });
    }
    createPayment(data) {
        return this.prisma.partnerPayment.create({ data });
    }
    capitalRows(partnerId) {
        return this.prisma.partnerCapitalMovement.findMany({
            where: { partnerId },
            select: { id: true, date: true, amount: true, note: true, treasuryId: true, createdById: true },
        });
    }
    paymentRows(partnerId) {
        return this.prisma.partnerPayment.findMany({
            where: { partnerId },
            select: { id: true, date: true, amount: true, note: true, treasuryId: true, createdById: true },
        });
    }
    async ensureParty(partner) {
        const data = { name: partner.name, opening: -(partner.capital || 0) };
        if (partner.partyId) {
            await this.prisma.party.update({ where: { id: partner.partyId }, data });
            return partner.partyId;
        }
        const party = await this.prisma.party.create({ data: { ...data, role: 'PARTNER' } });
        await this.prisma.partner.update({ where: { id: partner.id }, data: { partyId: party.id } });
        return party.id;
    }
    async clear(partyId) {
        await this.prisma.$transaction([
            this.prisma.transaction.deleteMany({ where: { partyId, ...LINKED } }),
            this.prisma.party.update({ where: { id: partyId }, data: { opening: 0 } }),
        ]);
    }
    async apply(partyId, rows) {
        const existing = await this.prisma.transaction.findMany({
            where: { partyId, ...LINKED },
            select: {
                id: true, partnerItemId: true, partnerCapitalId: true, partnerPaymentId: true, partnerVehicleId: true,
                partnerTruckId: true, partnerTruckSaleId: true, partnerManifestId: true,
                type: true, date: true, treasuryId: true, debit: true, credit: true,
                cashIn: true, cashOut: true, expAmt: true, note: true,
            },
        });
        const have = new Map(existing.map((t) => [keyOf(t), t]));
        const want = new Map(rows.map((r) => [keyOf(r), r]));
        const ops = [];
        for (const [k, r] of want) {
            const t = have.get(k);
            const { createdById, ...fields } = r;
            if (!t) {
                ops.push(this.prisma.transaction.create({ data: { ...r, partyId } }));
                continue;
            }
            const same = t.type === r.type && t.date.getTime() === r.date.getTime() && t.treasuryId === r.treasuryId
                && t.debit === r.debit && t.credit === r.credit && t.cashIn === r.cashIn && t.cashOut === r.cashOut
                && t.expAmt === r.expAmt && t.note === r.note;
            if (!same)
                ops.push(this.prisma.transaction.update({ where: { id: t.id }, data: fields }));
        }
        const extra = existing.filter((t) => !want.has(keyOf(t))).map((t) => t.id);
        if (extra.length)
            ops.push(this.prisma.transaction.deleteMany({ where: { id: { in: extra } } }));
        if (ops.length)
            await this.prisma.$transaction(ops);
    }
    allPartners() {
        return this.prisma.partner.findMany({ select: { uid: true } });
    }
    async deleteParty(partyId) {
        await this.prisma.party.delete({ where: { id: partyId } });
    }
};
exports.SettlementLedgerRepository = SettlementLedgerRepository;
exports.SettlementLedgerRepository = SettlementLedgerRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SettlementLedgerRepository);
//# sourceMappingURL=settlement-ledger.repository.js.map