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
var PushDispatcher_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.PushDispatcher = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const event_groups_1 = require("./event-groups");
const lookup_names_1 = require("./lookup-names");
const party_notifier_1 = require("./party-notifier");
const push_service_1 = require("./push.service");
const request_tracker_1 = require("./request-tracker");
const treasury_changes_1 = require("./treasury-changes");
const TICK_MS = 3_000;
const PURGE_EVERY_MS = 3_600_000;
const KEEP_DAYS = 7;
let PushDispatcher = PushDispatcher_1 = class PushDispatcher {
    constructor(prisma, push, tracker, parties) {
        this.prisma = prisma;
        this.push = push;
        this.tracker = tracker;
        this.parties = parties;
        this.log = new common_1.Logger(PushDispatcher_1.name);
        this.running = false;
        this.purgedAt = 0;
    }
    onModuleInit() {
        this.timer = setInterval(() => void this.tick(), TICK_MS);
    }
    onModuleDestroy() {
        clearInterval(this.timer);
    }
    async tick() {
        if (this.running)
            return;
        this.running = true;
        try {
            const done = await Promise.allSettled([this.dispatch(), this.parties.dispatch()]);
            for (const r of done)
                if (r.status === 'rejected')
                    this.log.error(`dispatch failed: ${r.reason?.message}`);
            if (Date.now() - this.purgedAt > PURGE_EVERY_MS) {
                this.purgedAt = Date.now();
                await this.purge();
                await this.parties.purge(new Date(Date.now() - KEEP_DAYS * 86_400_000));
            }
        }
        catch (e) {
            this.log.error(`dispatch failed: ${e?.message}`);
        }
        finally {
            this.running = false;
        }
    }
    purge() {
        const old = new Date(Date.now() - KEEP_DAYS * 86_400_000);
        return this.prisma.$executeRaw `
      DELETE FROM "TreasuryEvent" e WHERE e."processedAt" < ${old} AND NOT EXISTS (
        SELECT 1 FROM "TreasuryClosing" c WHERE c."treasuryId" <> ALL(e."closedFor") AND c."treasuryId" IN (
          (e."before"->>'treasuryId')::int, (e."before"->>'treasuryId2')::int,
          (e."after"->>'treasuryId')::int, (e."after"->>'treasuryId2')::int))`;
    }
    async dispatch() {
        const events = (await this.prisma.treasuryEvent.findMany({
            where: { processedAt: null }, orderBy: { id: 'asc' }, take: 1000,
        }));
        if (!events.length)
            return;
        const groups = (0, event_groups_1.readyGroups)(events, (at) => this.tracker.during(at), Date.now());
        if (!groups.length)
            return;
        const processedAt = new Date();
        await this.prisma.$transaction(groups.map((g) => this.prisma.treasuryEvent.updateMany({
            where: { id: { in: g.events.map((e) => e.id) } },
            data: { processedAt, groupId: g.events[0].id, actor: g.actor ?? null },
        })));
        const users = await this.prisma.user.findMany({
            where: { notifyTreasuryIds: { isEmpty: false } },
            select: { id: true, notifyTreasuryIds: true, pushSubscriptions: true },
        });
        if (!users.length)
            return;
        const watched = await this.prisma.treasuryAccount.findMany({
            where: { uid: { in: users.flatMap((u) => u.notifyTreasuryIds) } },
            select: { id: true, uid: true, name: true, currency: true },
        });
        const names = await (0, lookup_names_1.lookupNames)(this.prisma, groups.flatMap((g) => g.events));
        for (const g of groups) {
            for (const t of watched) {
                const changes = (0, treasury_changes_1.netChanges)(g.events, t.id);
                const actor = g.actor ?? (0, lookup_names_1.creatorOf)(changes, names);
                const message = (0, treasury_changes_1.composeMessage)(changes, t, names, actor);
                if (!message)
                    continue;
                await Promise.all(users.filter((u) => u.notifyTreasuryIds.includes(t.uid))
                    .map((u) => this.push.deliver(u, message, `/treasury?t=${t.uid}`)));
            }
        }
    }
};
exports.PushDispatcher = PushDispatcher;
exports.PushDispatcher = PushDispatcher = PushDispatcher_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, push_service_1.PushService, request_tracker_1.RequestTracker, party_notifier_1.PartyNotifier])
], PushDispatcher);
//# sourceMappingURL=push.dispatcher.js.map