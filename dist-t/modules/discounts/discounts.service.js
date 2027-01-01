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
exports.DiscountsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const discounts_repository_1 = require("./discounts.repository");
let DiscountsService = class DiscountsService {
    constructor(repo, prisma) {
        this.repo = repo;
        this.prisma = prisma;
    }
    async findAll(q) {
        await this.repo.processDue().catch(() => undefined);
        return this.repo.findAll(q);
    }
    create(dto, createdById) { return this.repo.create(dto, createdById); }
    listSchedules() { return this.repo.listSchedules(); }
    async createSchedule(dto) {
        const s = await this.repo.createSchedule(dto);
        await this.repo.processDue().catch(() => undefined);
        return s;
    }
    removeSchedule(uid) { return this.repo.removeSchedule(uid); }
    async remove(id, cascade) {
        const d = await this.repo.findByUid(id);
        if (!d)
            throw new common_1.NotFoundException('Discount not found');
        if (!cascade) {
            const related = await this.prisma.transaction.count({ where: { discountId: d.id } });
            if (related > 0) {
                throw new common_1.ConflictException(`يوجد ${related} حركة مرتبطة بهذا الخصم — أكّد حذفها معه`);
            }
        }
        return this.repo.remove(id);
    }
};
exports.DiscountsService = DiscountsService;
exports.DiscountsService = DiscountsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [discounts_repository_1.DiscountsRepository, prisma_service_1.PrismaService])
], DiscountsService);
//# sourceMappingURL=discounts.service.js.map