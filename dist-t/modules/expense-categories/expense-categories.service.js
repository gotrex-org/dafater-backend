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
exports.ExpenseCategoriesService = void 0;
const common_1 = require("@nestjs/common");
const expense_categories_repository_1 = require("./expense-categories.repository");
let ExpenseCategoriesService = class ExpenseCategoriesService {
    constructor(repo) {
        this.repo = repo;
    }
    findAll(q) { return this.repo.findAll(q); }
    async create(dto) {
        const name = dto.name.trim();
        const activity = dto.activity ?? ((dto.group ?? 'WAREHOUSE') === 'WAREHOUSE' ? 'SHIPPING' : 'TRADE');
        const existing = await this.repo.findByName(name);
        if (existing && !existing.hidden)
            throw new common_1.ConflictException('يوجد بند بنفس الاسم');
        if (existing)
            return this.repo.restore(existing.id, { ...dto, name, activity });
        return this.repo.create({ ...dto, name, activity });
    }
    update(id, dto) { return this.repo.update(id, dto); }
    async remove(id) {
        const u = await this.repo.usage(id);
        if (!u)
            throw new common_1.NotFoundException('البند غير موجود');
        if (u.used) {
            await this.repo.archive(u.id);
            return { ok: true, archived: true };
        }
        await this.repo.remove(id);
        return { ok: true, archived: false };
    }
};
exports.ExpenseCategoriesService = ExpenseCategoriesService;
exports.ExpenseCategoriesService = ExpenseCategoriesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [expense_categories_repository_1.ExpenseCategoriesRepository])
], ExpenseCategoriesService);
//# sourceMappingURL=expense-categories.service.js.map