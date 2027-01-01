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
exports.DriversService = void 0;
const common_1 = require("@nestjs/common");
const drivers_repository_1 = require("./drivers.repository");
let DriversService = class DriversService {
    constructor(repo) {
        this.repo = repo;
    }
    findAll(q) { return this.repo.findAll(q); }
    findOne(id) { return this.repo.findOne(id); }
    create(dto) { return this.repo.create(dto); }
    upsertByName(name, data) { return this.repo.upsertByName(name, data); }
    update(id, dto) { return this.repo.update(id, dto); }
    remove(id) { return this.repo.remove(id); }
    createAdvance(dto, createdById) { return this.repo.createAdvance(dto, createdById); }
    listAdvances(driverName) { return this.repo.listAdvances(driverName); }
    deleteAdvance(uid) { return this.repo.deleteAdvance(uid); }
};
exports.DriversService = DriversService;
exports.DriversService = DriversService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [drivers_repository_1.DriversRepository])
], DriversService);
//# sourceMappingURL=drivers.service.js.map