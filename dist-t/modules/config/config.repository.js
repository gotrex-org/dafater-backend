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
exports.AppConfigRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
let AppConfigRepository = class AppConfigRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    get() {
        return this.prisma.config.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
    }
    update(dto) {
        const data = {};
        if (dto.orderEmail !== undefined)
            data.orderEmail = dto.orderEmail;
        if (dto.delayGraceDays !== undefined)
            data.delayGraceDays = dto.delayGraceDays;
        if (dto.delayFeePerDay !== undefined)
            data.delayFeePerDay = dto.delayFeePerDay;
        if (dto.salaryShippingPct !== undefined)
            data.salaryShippingPct = dto.salaryShippingPct;
        return this.prisma.config.upsert({
            where: { id: 1 },
            update: data,
            create: { id: 1, ...data },
        });
    }
};
exports.AppConfigRepository = AppConfigRepository;
exports.AppConfigRepository = AppConfigRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AppConfigRepository);
//# sourceMappingURL=config.repository.js.map