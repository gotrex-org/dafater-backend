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
exports.DailyTasksService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const cartons_account_1 = require("../../common/cartons-account");
const balances_service_1 = require("../balances/balances.service");
const late_clients_1 = require("./late-clients");
const latest = (dates) => dates.reduce((a, d) => (d && (!a || d > a) ? d : a), null);
const earliest = (dates) => dates.reduce((a, d) => (d && (!a || d < a) ? d : a), null);
let DailyTasksService = class DailyTasksService {
    constructor(prisma, balances) {
        this.prisma = prisma;
        this.balances = balances;
    }
    async list(user) {
        const can = (view) => !!user.admin || !!user.views?.includes(view);
        const hidden = new Set(user.admin ? [] : user.ledgerPartyIds ?? []);
        const [manifests, pendingInvoices, approvals, late] = await Promise.all([
            can('manifests') ? this.manifestsWithoutFreight(hidden) : undefined,
            can('invoices') ? this.pendingInvoices(hidden) : undefined,
            user.isPrimary ? this.approvals() : undefined,
            can('ledger') ? this.lateClients(hidden) : undefined,
        ]);
        return { manifests, pendingInvoices, approvals, lateClients: late, lateAfterDays: late_clients_1.LATE_AFTER_DAYS };
    }
    async manifestsWithoutFreight(hidden) {
        const rows = await this.prisma.manifest.findMany({
            where: { vehicleSource: 'OURS', driverTrips: { none: { agreedFreight: { gt: 0 } } } },
            orderBy: { date: 'desc' },
            select: {
                uid: true, no: true, date: true, clientName: true, vehicleNo: true, vehicleLabel: true,
                invoice: { select: { party: { select: { uid: true } } } },
                deal: { select: { client: { select: { uid: true } } } },
            },
        });
        const names = new Set(hidden.size
            ? (await this.prisma.party.findMany({ where: { uid: { in: [...hidden] } }, select: { name: true } })).map((p) => p.name)
            : []);
        return rows
            .filter((m) => !names.has(m.clientName) && !hidden.has(m.invoice?.party.uid ?? '') && !hidden.has(m.deal?.client.uid ?? ''))
            .map((m) => ({ id: m.uid, no: m.no, date: m.date, clientName: m.clientName, vehicle: m.vehicleLabel || m.vehicleNo || null }));
    }
    async pendingInvoices(hidden) {
        const rows = await this.prisma.invoice.findMany({
            where: { kind: 'SALE', pending: true, hidden: false, party: { uid: { notIn: [...hidden] } } },
            orderBy: { date: 'desc' },
            select: { uid: true, no: true, date: true, party: { select: { name: true } } },
        });
        return rows.map((i) => ({ id: i.uid, no: i.no, date: i.date, partyName: i.party.name }));
    }
    async approvals() {
        const requester = { select: { name: true } };
        const partner = { select: { uid: true, name: true } };
        const [edits, deletes, items, vehicles] = await Promise.all([
            this.prisma.invoiceEditRequest.findMany({
                orderBy: { createdAt: 'desc' },
                select: { uid: true, createdAt: true, requestedBy: requester, invoice: { select: { no: true, kind: true, party: { select: { name: true } } } } },
            }),
            this.prisma.deleteRequest.findMany({
                orderBy: { createdAt: 'desc' },
                select: { uid: true, createdAt: true, entity: true, summary: true, requestedBy: requester },
            }),
            this.prisma.partnerItem.findMany({
                where: { approved: false, partner: { active: true, shareBasis: 'FIXED' } },
                orderBy: { createdAt: 'desc' },
                select: { uid: true, createdAt: true, partner, product: { select: { name: true } }, invoice: { select: { no: true } }, deal: { select: { no: true } } },
            }),
            this.prisma.partnerManifest.findMany({
                where: { approved: false, partner: { active: true, shippingEnabled: true } },
                orderBy: { createdAt: 'desc' },
                select: { uid: true, createdAt: true, partner, manifest: { select: { no: true, clientName: true, vehicleLabel: true, vehicleNo: true } } },
            }),
        ]);
        return [
            ...edits.map((r) => ({
                type: 'invoice-edit', id: r.uid, createdAt: r.createdAt, by: r.requestedBy?.name ?? null,
                title: `تعديل فاتورة ${r.invoice.kind === 'SALE' ? 'بيع' : 'شراء'} رقم ${r.invoice.no}`, detail: r.invoice.party.name,
            })),
            ...deletes.map((r) => ({
                type: 'delete', id: r.uid, createdAt: r.createdAt, by: r.requestedBy?.name ?? null,
                title: 'طلب حذف', entity: r.entity, detail: r.summary,
            })),
            ...items.map((r) => ({
                type: 'settlement-item', id: r.uid, createdAt: r.createdAt, by: r.partner.name, partnerId: r.partner.uid,
                title: `صنف تصفية: ${r.product.name}`,
                detail: r.invoice ? `فاتورة شراء رقم ${r.invoice.no}` : r.deal ? `بيع خارجي رقم ${r.deal.no}` : null,
            })),
            ...vehicles.map((r) => ({
                type: 'settlement-vehicle', id: r.uid, createdAt: r.createdAt, by: r.partner.name, partnerId: r.partner.uid,
                title: `عربية تصفية: ${r.manifest.vehicleLabel || r.manifest.vehicleNo || `كشف رقم ${r.manifest.no}`}`, detail: r.manifest.clientName,
            })),
        ];
    }
    async lateClients(hidden) {
        const linked = { select: { id: true, uid: true } };
        const [clients, balances, collections, first] = await Promise.all([
            this.prisma.party.findMany({
                where: { role: 'CLIENT', hidden: false, isDirectSale: false },
                select: { id: true, uid: true, name: true, currency: true, linkedParty: linked, linkedFrom: linked },
            }),
            this.balances.allPartyBalances(),
            this.prisma.transaction.groupBy({
                by: ['partyId'], _max: { date: true },
                where: {
                    partyId: { not: null }, credit: { gt: 0 },
                    OR: [{ cashIn: { gt: 0 }, type: { not: 'مبلغ مسترد' } }, { type: cartons_account_1.CARTONS_TOPUP_TYPE }],
                },
            }),
            this.prisma.transaction.groupBy({ by: ['partyId'], _min: { date: true }, where: { partyId: { not: null } } }),
        ]);
        const collected = new Map(collections.map((c) => [c.partyId, c._max.date]));
        const started = new Map(first.map((c) => [c.partyId, c._min.date]));
        return (0, late_clients_1.lateClients)(clients.flatMap((p) => {
            const partner = p.linkedParty ?? p.linkedFrom;
            if (hidden.has(p.uid) || (partner && hidden.has(partner.uid)))
                return [];
            const ids = partner ? [p.id, partner.id] : [p.id];
            return [{
                    uid: p.uid, name: p.name, currency: p.currency,
                    balance: ids.reduce((s, id) => s + (balances[id] ?? 0), 0),
                    lastCollection: latest(ids.map((id) => collected.get(id))),
                    firstMovement: earliest(ids.map((id) => started.get(id))),
                }];
        }));
    }
};
exports.DailyTasksService = DailyTasksService;
exports.DailyTasksService = DailyTasksService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, balances_service_1.BalancesService])
], DailyTasksService);
//# sourceMappingURL=daily-tasks.service.js.map