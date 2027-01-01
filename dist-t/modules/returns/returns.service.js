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
exports.ReturnsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const returns_repository_1 = require("./returns.repository");
let ReturnsService = class ReturnsService {
    constructor(repo, prisma) {
        this.repo = repo;
        this.prisma = prisma;
    }
    findAll(q, kind) { return this.repo.findAll(q, kind); }
    async findOne(id) {
        const ret = await this.repo.findOne(id);
        if (!ret)
            throw new common_1.NotFoundException('Return not found');
        return ret;
    }
    create(dto, createdById) { return this.repo.create(dto, createdById); }
    peekNextNo(partyUid) { return this.repo.peekNextNo(partyUid); }
    async update(id, dto) {
        const ret = await this.repo.findByUid(id);
        if (!ret)
            throw new common_1.NotFoundException('المرتجع غير موجود');
        return this.repo.update(id, dto);
    }
    async remove(id, cascade) {
        const ret = await this.repo.findByUid(id);
        if (!ret)
            throw new common_1.NotFoundException('Return not found');
        if (!cascade) {
            const related = await this.prisma.transaction.count({ where: { returnId: ret.id } });
            if (related > 0) {
                throw new common_1.ConflictException(`يوجد ${related} حركة مالية مرتبطة بهذا المرتجع — أكّد حذفها معه لحذف المرتجع`);
            }
        }
        return this.repo.remove(id);
    }
};
exports.ReturnsService = ReturnsService;
exports.ReturnsService = ReturnsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [returns_repository_1.ReturnsRepository, prisma_service_1.PrismaService])
], ReturnsService);
//# sourceMappingURL=returns.service.js.map