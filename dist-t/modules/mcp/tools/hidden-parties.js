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
exports.HiddenParties = void 0;
exports.hiddenFrom = hiddenFrom;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
let HiddenParties = class HiddenParties {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async of(user) {
        if (user.admin || !user.ledgerPartyIds.length)
            return hiddenFrom([]);
        const inList = { uid: { in: user.ledgerPartyIds } };
        return hiddenFrom(await this.prisma.party.findMany({
            where: { OR: [inList, { linkedParty: inList }, { linkedFrom: inList }] }, select: { uid: true, name: true },
        }));
    }
};
exports.HiddenParties = HiddenParties;
exports.HiddenParties = HiddenParties = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], HiddenParties);
function hiddenFrom(rows) {
    const uids = new Set(rows.map((r) => r.uid));
    const names = new Set(rows.map((r) => r.name));
    return {
        uid: (u) => !!u && uids.has(u),
        name: (n) => (n && names.has(n) ? 'طرف مخفي' : n),
    };
}
//# sourceMappingURL=hidden-parties.js.map