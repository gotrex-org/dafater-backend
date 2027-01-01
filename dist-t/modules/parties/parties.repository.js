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
exports.PartiesRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const LINKED_SELECT = { id: true, uid: true, name: true, role: true, currency: true, opening: true };
let PartiesRepository = class PartiesRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async findAll(q, role, includeHidden = false, excludeUids) {
        const where = {
            ...(role ? { role } : {}),
            ...(includeHidden ? {} : { hidden: false }),
            ...(excludeUids?.length ? { uid: { notIn: excludeUids } } : {}),
        };
        return (0, pagination_1.paginateSearch)(this.prisma.party, q, {
            where,
            orderBy: { name: 'asc' },
            include: { linkedParty: { select: LINKED_SELECT }, linkedFrom: { select: LINKED_SELECT } },
        }, { name: true }, (r) => [r.name]);
    }
    findOneByUid(uid) {
        return this.prisma.party.findUnique({
            where: { uid },
            include: { linkedParty: { select: LINKED_SELECT }, linkedFrom: { select: LINKED_SELECT } },
        });
    }
    findRawByUid(uid) {
        return this.prisma.party.findUniqueOrThrow({ where: { uid }, select: { id: true, uid: true, name: true, currency: true } });
    }
    async lastActivityByParty() {
        const acts = await this.prisma.transaction.groupBy({
            by: ['partyId'], _max: { date: true }, where: { partyId: { not: null } },
        });
        const lastById = {};
        for (const a of acts)
            if (a.partyId != null)
                lastById[a.partyId] = a._max.date;
        return lastById;
    }
    async ledgerTransactions(partyIds) {
        return this.prisma.transaction.findMany({
            where: { partyId: { in: partyIds } },
            orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
            include: {
                party: { select: { uid: true, name: true, role: true } },
                invoice: {
                    select: {
                        uid: true, no: true,
                        manifests: {
                            select: { date: true, no: true, driverTrips: { select: { arrivalDate: true } } },
                            orderBy: { date: 'asc' },
                            take: 1,
                        },
                        items: { select: { qty: true, price: true, product: { select: { name: true } } } },
                        charges: { select: { qty: true, price: true, chargeType: { select: { name: true } } } },
                    },
                },
                deal: {
                    select: {
                        uid: true, no: true,
                        items: { select: { qty: true, price: true, buyPrice: true, product: { select: { name: true } } } },
                        charges: { select: { qty: true, price: true, chargeType: { select: { name: true } } } },
                        manifests: {
                            select: { date: true, no: true, driverTrips: { select: { arrivalDate: true } } },
                            orderBy: { date: 'asc' },
                            take: 1,
                        },
                    },
                },
                return: {
                    select: {
                        uid: true,
                        no: true,
                        items: { select: { qty: true, price: true, product: { select: { name: true } } } },
                    },
                },
            },
        });
    }
    async countRelated(id) {
        const [transactions, invoices, deals, requests] = await Promise.all([
            this.prisma.transaction.count({ where: { partyId: id } }),
            this.prisma.invoice.count({ where: { partyId: id } }),
            this.prisma.deal.count({ where: { OR: [{ clientId: id }, { supplierId: id }] } }),
            this.prisma.request.count({ where: { clientId: id } }),
        ]);
        return transactions + invoices + deals + requests;
    }
    archive(id) {
        return this.prisma.party.update({ where: { id }, data: { hidden: true } });
    }
    async removeCascade(id) {
        await this.prisma.invoice.deleteMany({ where: { partyId: id } });
        await this.prisma.deal.deleteMany({ where: { OR: [{ clientId: id }, { supplierId: id }] } });
        await this.prisma.request.deleteMany({ where: { clientId: id } });
        return this.prisma.party.delete({ where: { id } });
    }
    async findOrCreateDirectSaleParty() {
        const existing = await this.prisma.party.findFirst({ where: { isDirectSale: true } });
        if (existing)
            return existing;
        return this.prisma.party.create({
            data: { name: 'بيع مباشر', role: 'CLIENT', type: 'INVOICE', isDirectSale: true },
        });
    }
    setLink(uid, linkedPartyId) {
        return this.prisma.party.update({ where: { uid }, data: { linkedPartyId } });
    }
    clearLink(uid) {
        return this.prisma.party.update({ where: { uid }, data: { linkedPartyId: null } });
    }
    create(dto) {
        return this.prisma.party.create({ data: dto });
    }
    update(id, dto) {
        return this.prisma.party.update({ where: { uid: id }, data: dto });
    }
    async renameReferences(oldName, newName) {
        await this.prisma.$transaction([
            this.prisma.manifest.updateMany({ where: { clientName: oldName }, data: { clientName: newName } }),
            this.prisma.driverTrip.updateMany({ where: { clientName: oldName }, data: { clientName: newName } }),
            this.prisma.invoice.updateMany({ where: { commissionTo: oldName }, data: { commissionTo: newName } }),
        ]);
    }
};
exports.PartiesRepository = PartiesRepository;
exports.PartiesRepository = PartiesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PartiesRepository);
//# sourceMappingURL=parties.repository.js.map