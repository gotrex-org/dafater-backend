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
exports.ExpenseCategoriesRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
let ExpenseCategoriesRepository = class ExpenseCategoriesRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findAll(q) {
        return (0, pagination_1.paginate)(this.prisma.expenseCategory, q, { where: { hidden: false }, orderBy: { name: 'asc' } });
    }
    findByName(name) {
        return this.prisma.expenseCategory.findFirst({ where: { name } });
    }
    create(dto) {
        return this.prisma.expenseCategory.create({ data: dto });
    }
    update(id, dto) {
        return this.prisma.expenseCategory.update({ where: { uid: id }, data: dto });
    }
    restore(id, dto) {
        return this.prisma.expenseCategory.update({ where: { id }, data: { ...dto, hidden: false } });
    }
    async usage(uid) {
        const c = await this.prisma.expenseCategory.findUnique({
            where: { uid },
            select: { id: true, _count: { select: { transactions: true, expenseSchedules: true } } },
        });
        return c ? { id: c.id, used: c._count.transactions + c._count.expenseSchedules > 0 } : null;
    }
    archive(id) {
        return this.prisma.expenseCategory.update({ where: { id }, data: { hidden: true } });
    }
    remove(id) {
        return this.prisma.expenseCategory.delete({ where: { uid: id } });
    }
};
exports.ExpenseCategoriesRepository = ExpenseCategoriesRepository;
exports.ExpenseCategoriesRepository = ExpenseCategoriesRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ExpenseCategoriesRepository);
//# sourceMappingURL=expense-categories.repository.js.map