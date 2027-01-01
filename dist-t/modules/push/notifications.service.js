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
exports.NotificationsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const pagination_1 = require("../../common/pagination");
let NotificationsService = class NotificationsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async list(userId, q) {
        return (0, pagination_1.paginate)(this.prisma.notification, { page: q.page, pageSize: q.pageSize }, {
            where: {
                userId,
                ...(q.status ? { readAt: q.status === 'unread' ? null : { not: null } } : {}),
            },
            select: { uid: true, title: true, body: true, url: true, createdAt: true, readAt: true },
            orderBy: { id: 'desc' },
        });
    }
    async unreadCount(userId) {
        return { count: await this.prisma.notification.count({ where: { userId, readAt: null } }) };
    }
    async setRead(userId, uid, read) {
        await this.prisma.notification.updateMany({
            where: { userId, uid, readAt: read ? null : { not: null } }, data: { readAt: read ? new Date() : null },
        });
        return { ok: true };
    }
    async readAll(userId) {
        await this.prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
        return { ok: true };
    }
};
exports.NotificationsService = NotificationsService;
exports.NotificationsService = NotificationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], NotificationsService);
//# sourceMappingURL=notifications.service.js.map