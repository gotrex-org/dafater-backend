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
exports.WarehousesRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
let WarehousesRepository = class WarehousesRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q) {
        return (0, pagination_1.paginate)(this.prisma.warehouse, q, { orderBy: { name: 'asc' } });
    }
    findByUid(uid) {
        return this.prisma.warehouse.findUnique({ where: { uid }, select: { id: true } });
    }
    create(dto) {
        return this.prisma.warehouse.create({ data: dto });
    }
    update(id, dto) {
        return this.prisma.warehouse.update({ where: { uid: id }, data: dto });
    }
    remove(id) {
        return this.prisma.warehouse.delete({ where: { uid: id } });
    }
};
exports.WarehousesRepository = WarehousesRepository;
exports.WarehousesRepository = WarehousesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], WarehousesRepository);
//# sourceMappingURL=warehouses.repository.js.map