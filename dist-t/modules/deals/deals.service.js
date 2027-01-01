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
exports.DealsService = void 0;
const common_1 = require("@nestjs/common");
const deals_repository_1 = require("./deals.repository");
const prisma_service_1 = require("../../prisma/prisma.service");
const manifest_trip_sync_1 = require("../../common/manifest-trip-sync");
const manifest_costs_1 = require("../../common/manifest-costs");
let DealsService = class DealsService {
    constructor(repo, prisma) {
        this.repo = repo;
        this.prisma = prisma;
    }
    findAll(q) { return this.repo.findAll(q); }
    findOne(uid) { return this.repo.findOne(uid); }
    create(dto, createdById) { return this.repo.create(dto, createdById); }
    async update(uid, dto, createdById) {
        const prev = await this.repo.clientIdOf(uid);
        const deal = await this.repo.update(uid, dto, createdById);
        if (prev && deal && deal.clientId !== prev.clientId) {
            await (0, manifest_trip_sync_1.propagateDocParty)(this.prisma, { dealId: prev.id }, prev.clientId, deal.clientId);
        }
        if (prev)
            await (0, manifest_costs_1.syncDocCosts)(this.prisma, { dealId: prev.id }, createdById);
        return deal;
    }
    updateCommission(uid, dto) { return this.repo.updateCommission(uid, dto); }
    async remove(id) {
        const trucks = await this.prisma.manifest.findMany({ where: { deal: { uid: id } }, select: { id: true } });
        const res = await this.repo.remove(id);
        for (const t of trucks)
            await (0, manifest_costs_1.syncManifestCosts)(this.prisma, t.id);
        return res;
    }
    peekNextNo(clientUid) { return this.repo.peekNextNo(clientUid); }
};
exports.DealsService = DealsService;
exports.DealsService = DealsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [deals_repository_1.DealsRepository, prisma_service_1.PrismaService])
], DealsService);
//# sourceMappingURL=deals.service.js.map