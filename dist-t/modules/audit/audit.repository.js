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
exports.AuditRepository = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
const local_day_1 = require("../../common/local-day");
let AuditRepository = class AuditRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    buildWhere(q, base = {}) {
        const where = { ...base };
        const createdAt = (0, local_day_1.localDayRange)(q.from, q.to);
        if (createdAt)
            where.createdAt = createdAt;
        return where;
    }
    list(q, base) {
        return (0, pagination_1.paginateSearch)(this.prisma.auditLog, q, { where: this.buildWhere(q, base), orderBy: { createdAt: 'desc' } }, { summary: true, userName: true }, (r) => [r.summary, r.userName]);
    }
    findAll(q, user, action, review) {
        const base = user ? { userName: user } : {};
        if (action && ['CREATE', 'UPDATE', 'DELETE'].includes(action))
            base.action = action;
        if (review && ['PENDING', 'APPROVED', 'REJECTED'].includes(review))
            base.reviewStatus = review;
        return this.list(q, base);
    }
    findTrash(q) {
        return this.list(q, { action: 'DELETE', snapshot: { not: client_1.Prisma.DbNull } });
    }
    findOneByUid(uid) {
        return this.prisma.auditLog.findUniqueOrThrow({ where: { uid } });
    }
    markReviewed(uid, status, reviewedBy) {
        return this.prisma.auditLog.update({
            where: { uid },
            data: { reviewStatus: status, reviewedBy, reviewedAt: new Date() },
        });
    }
    deleteByUid(uid) {
        return this.prisma.auditLog.delete({ where: { uid } });
    }
};
exports.AuditRepository = AuditRepository;
exports.AuditRepository = AuditRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], AuditRepository);
//# sourceMappingURL=audit.repository.js.map