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
var WatchersSync_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.WatchersSync = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const resolve_watchers_1 = require("./resolve-watchers");
const watchers_config_1 = require("./watchers.config");
let WatchersSync = WatchersSync_1 = class WatchersSync {
    constructor(prisma) {
        this.prisma = prisma;
        this.log = new common_1.Logger(WatchersSync_1.name);
    }
    async onApplicationBootstrap() {
        try {
            await this.sync();
        }
        catch (e) {
            this.log.error(`sync failed: ${e?.message}`);
        }
    }
    async sync() {
        const [users, treasuries] = await Promise.all([
            this.prisma.user.findMany({ select: { id: true, name: true } }),
            this.prisma.treasuryAccount.findMany({ select: { uid: true, name: true } }),
        ]);
        const { watch, closers, problems } = (0, resolve_watchers_1.resolveWatchers)(watchers_config_1.WATCHERS, users, treasuries);
        for (const p of problems)
            this.log.warn(p);
        for (const [id, uids] of watch) {
            if (!uids.length)
                continue;
            await this.prisma.user.update({ where: { id }, data: { notifyTreasuryIds: uids, closeTreasuryIds: closers.get(id) ?? [] } });
        }
        if (!problems.length) {
            await this.prisma.user.updateMany({
                where: { id: { notIn: [...watch.keys()] } }, data: { notifyTreasuryIds: [], closeTreasuryIds: [] },
            });
        }
        this.log.log(`watchers: ${watch.size}, treasuries: ${[...watch.values()].flat().length}, problems: ${problems.length}`);
    }
};
exports.WatchersSync = WatchersSync;
exports.WatchersSync = WatchersSync = WatchersSync_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WatchersSync);
//# sourceMappingURL=watchers.sync.js.map