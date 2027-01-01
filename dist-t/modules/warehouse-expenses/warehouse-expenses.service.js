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
exports.WarehouseExpensesService = void 0;
const common_1 = require("@nestjs/common");
const warehouse_expenses_repository_1 = require("./warehouse-expenses.repository");
let WarehouseExpensesService = class WarehouseExpensesService {
    constructor(repo) {
        this.repo = repo;
    }
    async listSchedules() {
        await this.repo.processDue().catch(() => undefined);
        return this.repo.listSchedules();
    }
    async createSchedule(dto) {
        const s = await this.repo.createSchedule(dto);
        await this.repo.processDue().catch(() => undefined);
        return s;
    }
    removeSchedule(uid) { return this.repo.removeSchedule(uid); }
    async listDues() {
        await this.repo.processDue().catch(() => undefined);
        return this.repo.listOpenDues();
    }
    async dueCount() {
        await this.repo.processDue().catch(() => undefined);
        return { count: await this.repo.countOpenDues() };
    }
    payDue(uid, treasuryId, createdById) {
        return this.repo.payDue(uid, treasuryId, createdById);
    }
};
exports.WarehouseExpensesService = WarehouseExpensesService;
exports.WarehouseExpensesService = WarehouseExpensesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [warehouse_expenses_repository_1.WarehouseExpensesRepository])
], WarehouseExpensesService);
//# sourceMappingURL=warehouse-expenses.service.js.map