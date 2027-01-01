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
exports.WhatsAppSectionsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../../prisma/prisma.service");
const LINK = { select: { uid: true, name: true } };
let WhatsAppSectionsService = class WhatsAppSectionsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    list(owner) {
        return this.prisma.whatsAppSection.findMany({
            select: { uid: true, name: true, active: true, party: LINK, warehouse: LINK, ...(owner ? { instructions: true } : {}) },
            orderBy: { id: 'asc' },
        });
    }
    async create(dto) {
        await this.check(dto);
        return this.prisma.whatsAppSection.create({
            data: {
                name: dto.name.trim(), instructions: dto.instructions?.trim() ?? '',
                ...(dto.partyId ? { party: { connect: { uid: dto.partyId } } } : {}),
                ...(dto.warehouseId ? { warehouse: { connect: { uid: dto.warehouseId } } } : {}),
            },
            select: { uid: true, name: true },
        });
    }
    async update(uid, dto) {
        const old = await this.prisma.whatsAppSection.findUnique({ where: { uid }, select: { id: true } });
        if (!old)
            throw new common_1.NotFoundException('القسم غير موجود');
        await this.check(dto, old.id);
        const link = (id) => (id === undefined ? undefined : id ? { connect: { uid: id } } : { disconnect: true });
        return this.prisma.whatsAppSection.update({
            where: { uid },
            data: {
                name: dto.name?.trim(), instructions: dto.instructions?.trim(), active: dto.active,
                party: link(dto.partyId), warehouse: link(dto.warehouseId),
            },
            select: { uid: true, name: true },
        });
    }
    async check(dto, exceptId) {
        if (dto.partyId && dto.warehouseId)
            throw new common_1.BadRequestException('اربط القسم بعميل أو بمخزن، وليس بالاثنين');
        if (dto.name === undefined)
            return;
        if (!dto.name.trim())
            throw new common_1.BadRequestException('اكتب اسم القسم');
        const taken = await this.prisma.whatsAppSection.findFirst({ where: { name: dto.name.trim(), id: { not: exceptId } }, select: { id: true } });
        if (taken)
            throw new common_1.BadRequestException('يوجد قسم بهذا الاسم');
    }
};
exports.WhatsAppSectionsService = WhatsAppSectionsService;
exports.WhatsAppSectionsService = WhatsAppSectionsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WhatsAppSectionsService);
//# sourceMappingURL=whatsapp-sections.service.js.map