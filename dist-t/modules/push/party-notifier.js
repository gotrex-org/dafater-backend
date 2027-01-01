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
exports.PartyNotifier = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const event_groups_1 = require("./event-groups");
const party_changes_1 = require("./party-changes");
const push_service_1 = require("./push.service");
const request_tracker_1 = require("./request-tracker");
const watchers_config_1 = require("./watchers.config");
let PartyNotifier = class PartyNotifier {
    constructor(prisma, push, tracker) {
        this.prisma = prisma;
        this.push = push;
        this.tracker = tracker;
    }
    purge(before) {
        return this.prisma.partyEvent.deleteMany({ where: { processedAt: { lt: before } } });
    }
    async dispatch() {
        const events = (await this.prisma.partyEvent.findMany({
            where: { processedAt: null }, orderBy: { id: 'asc' }, take: 1000,
        }));
        if (!events.length)
            return;
        const groups = (0, event_groups_1.readyGroups)(events, (at) => this.tracker.during(at), Date.now());
        if (!groups.length)
            return;
        await this.prisma.partyEvent.updateMany({
            where: { id: { in: groups.flatMap((g) => g.events.map((e) => e.id)) } }, data: { processedAt: new Date() },
        });
        const users = await this.prisma.user.findMany({
            where: watchers_config_1.ACCOUNT_WATCHERS, select: { id: true, pushSubscriptions: true },
        });
        if (!users.length)
            return;
        const rows = groups.flatMap((g) => g.events).flatMap((e) => [e.before, e.after]).filter((r) => !!r);
        const [parties, creators] = await Promise.all([
            this.prisma.party.findMany({
                where: { id: { in: [...new Set(rows.map((r) => r.partyId))] } }, select: { id: true, uid: true, name: true, currency: true },
            }),
            this.prisma.user.findMany({
                where: { id: { in: [...new Set(rows.map((r) => r.createdById).filter((x) => !!x))] } }, select: { id: true, name: true },
            }),
        ]);
        const info = new Map(parties.map((p) => [p.id, p]));
        for (const g of groups) {
            const first = g.events[0].after?.createdById;
            const creator = !g.actor && first && g.events.every((e) => !e.before && e.after?.createdById === first)
                ? creators.find((u) => u.id === first) : undefined;
            const actorId = g.actorId ?? creator?.id;
            const to = users.filter((u) => u.id !== actorId);
            if (!to.length)
                continue;
            for (const { url, ...message } of (0, party_changes_1.composePartyMessages)(g.events, (id) => info.get(id), g.actor ?? creator?.name)) {
                await Promise.all(to.map((u) => this.push.deliver(u, message, url)));
            }
        }
    }
};
exports.PartyNotifier = PartyNotifier;
exports.PartyNotifier = PartyNotifier = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, push_service_1.PushService, request_tracker_1.RequestTracker])
], PartyNotifier);
//# sourceMappingURL=party-notifier.js.map