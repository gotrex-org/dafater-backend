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
exports.ManifestsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const clearance_repository_1 = require("../clearance/clearance.repository");
const pagination_1 = require("../../common/pagination");
const DEAL_LINK = { select: { uid: true, no: true, date: true } };
let ManifestsRepository = class ManifestsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q) {
        const where = {};
        if (q.from || q.to)
            where.date = {
                gte: q.from ? new Date(q.from) : undefined,
                lt: q.to ? new Date(new Date(q.to).getTime() + 86400000) : undefined,
            };
        return (0, pagination_1.paginateSearch)(this.prisma.manifest, q, {
            where,
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
            include: { items: { orderBy: { id: 'asc' } }, driverTrips: { select: { arrivalDate: true } }, invoice: { select: { uid: true, no: true, date: true, kind: true } }, deal: DEAL_LINK },
        }, { no: true, clientName: true, driverName: true, vehicleNo: true }, (r) => [r.no, r.clientName, r.driverName, r.vehicleNo]);
    }
    findOne(id) {
        return this.prisma.manifest.findUnique({
            where: { uid: id },
            include: {
                items: { orderBy: { id: 'asc' } },
                driverTrips: {
                    select: { uid: true, arrivalDate: true, driverName: true, vehicleNo: true, trailerNo: true, vehicleLabel: true, departureDate: true, agreedFreight: true },
                    orderBy: { id: 'asc' },
                },
                invoice: { select: { uid: true, no: true, date: true, kind: true } }, deal: DEAL_LINK,
                clearingAgentParty: { select: { uid: true, name: true } },
                transactions: { where: { type: clearance_repository_1.CLEARANCE_EXPENSE_TYPE }, select: { credit: true } },
            },
        });
    }
    async findForParty(partyUid) {
        const party = await this.prisma.party.findUnique({ where: { uid: partyUid }, select: { name: true } });
        if (!party)
            return [];
        return this.prisma.manifest.findMany({
            where: {
                OR: [
                    { clientName: party.name },
                    { invoice: { party: { uid: partyUid } } },
                    { deal: { client: { uid: partyUid } } },
                ],
            },
            include: { items: { orderBy: { id: 'asc' } }, driverTrips: { select: { arrivalDate: true } }, invoice: { select: { uid: true, no: true, date: true, kind: true } }, deal: DEAL_LINK },
            orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        });
    }
    async create(dto, finalNo) {
        const { items, date, invoiceId, dealId, no: _no, ...rest } = dto;
        return this.prisma.manifest.create({
            data: {
                ...rest,
                no: finalNo,
                date: new Date(date),
                invoice: invoiceId ? { connect: { uid: invoiceId } } : undefined,
                deal: dealId ? { connect: { uid: dealId } } : undefined,
                items: { create: items },
            },
            include: { items: { orderBy: { id: 'asc' } }, invoice: { select: { uid: true, no: true, date: true, kind: true } }, deal: DEAL_LINK },
        });
    }
    async nextNoForClient(clientName) {
        const rows = await this.prisma.manifest.findMany({
            where: clientName ? { clientName } : {},
            select: { no: true },
        });
        const max = rows.reduce((mx, r) => {
            const n = parseInt(r.no, 10);
            return Number.isFinite(n) && n > mx ? n : mx;
        }, 0);
        return String(max + 1);
    }
    async update(id, dto) {
        const { items, date, invoiceId, dealId, ...rest } = dto;
        return this.prisma.manifest.update({
            where: { uid: id },
            data: {
                ...rest,
                ...(date ? { date: new Date(date) } : {}),
                ...(invoiceId !== undefined
                    ? { invoice: invoiceId ? { connect: { uid: invoiceId } } : { disconnect: true } }
                    : {}),
                ...(dealId !== undefined
                    ? { deal: dealId ? { connect: { uid: dealId } } : { disconnect: true } }
                    : invoiceId ? { deal: { disconnect: true } } : {}),
                ...(dealId && invoiceId === undefined ? { invoice: { disconnect: true } } : {}),
                ...(items !== undefined ? { items: { deleteMany: {}, createMany: { data: items } } } : {}),
            },
            include: { items: { orderBy: { id: 'asc' } }, invoice: { select: { uid: true, no: true, date: true, kind: true } }, deal: DEAL_LINK },
        });
    }
    async remove(id) {
        const posted = await this.prisma.partnerManifest.findFirst({
            where: { manifest: { uid: id }, postingId: { not: null } },
            select: { partner: { select: { name: true } } },
        });
        if (posted)
            throw new common_1.BadRequestException(`العربية مرحّلة في تصفية ${posted.partner.name}. احذف الترحيل أولاً`);
        const m = await this.prisma.manifest.findUniqueOrThrow({ where: { uid: id }, select: { id: true } });
        const [, deleted] = await this.prisma.$transaction([
            this.prisma.transaction.deleteMany({ where: { manifestId: m.id, manifestAuto: { not: null } } }),
            this.prisma.manifest.delete({ where: { id: m.id } }),
        ]);
        return deleted;
    }
};
exports.ManifestsRepository = ManifestsRepository;
exports.ManifestsRepository = ManifestsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ManifestsRepository);
//# sourceMappingURL=manifests.repository.js.map