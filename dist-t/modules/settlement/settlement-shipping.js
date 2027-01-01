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
exports.SettlementShipping = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const vehicle_profit_1 = require("../../common/vehicle-profit");
const r2 = (n) => (n < 0 ? -Math.round(-n * 100) / 100 : Math.round(n * 100) / 100);
const day = (d) => d.toISOString().slice(0, 10);
const MANIFEST_SELECT = {
    id: true, uid: true, no: true, date: true, vehicleNo: true, vehicleLabel: true, trailerNo: true,
    driverName: true, clientName: true,
    invoice: { select: { no: true } }, deal: { select: { no: true } },
};
let SettlementShipping = class SettlementShipping {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async profits(manifestIds) {
        const rows = await (0, vehicle_profit_1.computeVehicleProfits)(this.prisma, manifestIds ? { id: { in: manifestIds } } : {});
        return new Map(rows.map((v) => [v.id, v.unassignedCharges.length ? null : r2(v.profit)]));
    }
    base(m) {
        return {
            id: m.uid,
            no: m.no,
            date: day(m.date),
            vehicleNo: m.vehicleNo,
            vehicleLabel: m.vehicleLabel,
            trailerNo: m.trailerNo,
            driverName: m.driverName,
            clientName: m.clientName,
            invoiceNo: m.invoice?.no ?? m.deal?.no ?? null,
        };
    }
    async list(partnerId, withProfit) {
        const rows = await this.prisma.partnerManifest.findMany({
            where: { partnerId },
            include: { manifest: { select: MANIFEST_SELECT }, posting: { select: { id: true, uid: true, no: true, date: true } } },
        });
        const profit = withProfit && rows.length ? await this.profits(rows.map((r) => r.manifestId)) : new Map();
        return rows
            .map((r) => {
            const posted = r.posting != null && r.postedAmount != null;
            const raw = posted ? r.postedAmount : r.approved ? r.amount : null;
            return {
                ...this.base(r.manifest),
                rowId: r.id,
                approved: r.approved,
                priced: r.approved && r.amount != null,
                posted,
                posting: r.posting ? { id: r.posting.uid, no: r.posting.no, date: r.posting.date } : null,
                postingRowId: r.postingId,
                amount: raw == null ? null : r2(raw),
                rawAmount: raw ?? 0,
                profit: profit.get(r.manifest.uid) ?? null,
            };
        })
            .sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no));
    }
    async candidates(partnerId, withProfit) {
        const [manifests, picked, profit] = await Promise.all([
            this.prisma.manifest.findMany({ orderBy: [{ date: 'desc' }, { id: 'desc' }], select: MANIFEST_SELECT }),
            this.prisma.partnerManifest.findMany({ where: { partnerId }, select: { manifestId: true, approved: true } }),
            withProfit ? this.profits(null) : Promise.resolve(new Map()),
        ]);
        const mark = new Map(picked.map((p) => [p.manifestId, p.approved]));
        return manifests.map((m) => ({
            ...this.base(m),
            selected: mark.has(m.id),
            approved: mark.get(m.id) === true,
            profit: profit.get(m.uid) ?? null,
        }));
    }
    async add(partnerId, manifestUids, approved) {
        const manifests = await this.prisma.manifest.findMany({ where: { uid: { in: manifestUids } }, select: { id: true } });
        if (!manifests.length)
            throw new common_1.BadRequestException('لم يتم العثور على العربيات المحددة');
        const res = await this.prisma.partnerManifest.createMany({
            data: manifests.map((m) => ({ partnerId, manifestId: m.id, approved })),
            skipDuplicates: true,
        });
        return { added: res.count, skipped: manifestUids.length - res.count };
    }
    async row(partnerId, manifestUid) {
        const row = await this.prisma.partnerManifest.findFirst({ where: { partnerId, manifest: { uid: manifestUid } } });
        if (!row)
            throw new common_1.NotFoundException('هذه العربية غير محددة في التصفية');
        return row;
    }
    async remove(partnerId, manifestUid) {
        const row = await this.row(partnerId, manifestUid);
        if (row.postingId)
            throw new common_1.BadRequestException('العربية مرحّلة لكشف الحساب. احذف الترحيل أولاً');
        await this.prisma.partnerManifest.delete({ where: { id: row.id } });
        return { ok: true };
    }
    async setAmount(partnerId, manifestUid, amount) {
        if (!(amount > 0))
            throw new common_1.BadRequestException('المبلغ يجب أن يكون أكبر من صفر');
        const row = await this.row(partnerId, manifestUid);
        const posted = row.postingId != null;
        await this.prisma.partnerManifest.update({
            where: { id: row.id },
            data: { amount: r2(amount), approved: true, ...(posted ? { postedAmount: r2(amount) } : {}) },
        });
        return { posted };
    }
};
exports.SettlementShipping = SettlementShipping;
exports.SettlementShipping = SettlementShipping = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], SettlementShipping);
//# sourceMappingURL=settlement-shipping.js.map