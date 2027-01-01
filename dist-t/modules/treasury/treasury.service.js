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
exports.TreasuryService = void 0;
const common_1 = require("@nestjs/common");
const balances_service_1 = require("../balances/balances.service");
const treasury_repository_1 = require("./treasury.repository");
let TreasuryService = class TreasuryService {
    constructor(repo, balances) {
        this.repo = repo;
        this.balances = balances;
    }
    async findAll(q, user) {
        const restricted = !user?.admin && user?.treasuryIds?.length ? user.treasuryIds : undefined;
        const result = await this.repo.findAll(q, restricted);
        result.data = await Promise.all(result.data.map(async (a) => ({ ...a, balance: await this.balances.treasuryBalance(a.id) })));
        return result;
    }
    movements(q, user) {
        const restricted = !user?.admin && user?.treasuryIds?.length ? user.treasuryIds : undefined;
        return this.repo.movements(q, restricted);
    }
    allNames() { return this.repo.allNames(); }
    expensesByCategory() { return this.repo.expensesByCategory(); }
    create(dto) { return this.repo.create(dto); }
    update(id, dto) { return this.repo.update(id, dto); }
    async remove(id, cascade) {
        const acc = await this.repo.findByUid(id);
        if (!acc)
            throw new common_1.NotFoundException('الخزينة غير موجودة');
        if (!cascade) {
            const related = await this.repo.countRelatedTransactions(acc.id);
            if (related > 0) {
                throw new common_1.ConflictException(`يوجد ${related} حركة نقدية مرتبطة بهذه الخزينة — احذفها أولاً أو أكّد حذفها معها`);
            }
        }
        return this.repo.removeCascade(acc.id);
    }
};
exports.TreasuryService = TreasuryService;
exports.TreasuryService = TreasuryService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [treasury_repository_1.TreasuryRepository,
        balances_service_1.BalancesService])
], TreasuryService);
//# sourceMappingURL=treasury.service.js.map