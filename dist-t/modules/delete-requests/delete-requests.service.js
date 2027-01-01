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
exports.DeleteRequestsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const audit_interceptor_1 = require("../audit/audit.interceptor");
const stripApi = (url) => url.replace(/^\/?api\//, '').replace(/^\//, '');
let DeleteRequestsService = class DeleteRequestsService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async request(url, userId) {
        const path = stripApi(url);
        const parts = path.split('?')[0].split('/').filter(Boolean);
        const entity = parts[0] ?? '';
        const summary = await (0, audit_interceptor_1.describeDeleteTarget)(this.prisma, parts).catch(() => null);
        await this.prisma.deleteRequest.upsert({
            where: { path },
            create: { path, entity, summary, requestedById: userId ?? null },
            update: { summary, requestedById: userId ?? null, createdAt: new Date() },
        });
        return { deleteRequested: true, message: 'تم إرسال طلب الحذف إلى المالك للموافقة' };
    }
    async list() {
        const rows = await this.prisma.deleteRequest.findMany({
            orderBy: { createdAt: 'desc' },
            include: { requestedBy: { select: { name: true } } },
        });
        return rows.map((r) => ({
            id: r.uid, path: r.path, entity: r.entity, summary: r.summary,
            requestedBy: r.requestedBy?.name ?? null, createdAt: r.createdAt,
        }));
    }
    async approve(uid, auth, mode) {
        const r = await this.find(uid);
        const [base, query = ''] = r.path.split('?');
        const qs = new URLSearchParams(query);
        if (mode)
            qs.set(mode, 'true');
        const q = qs.toString();
        const port = Number(process.env.PORT) || 4000;
        const res = await fetch(`http://127.0.0.1:${port}/api/${base}${q ? `?${q}` : ''}`, {
            method: 'DELETE',
            headers: auth ? { authorization: auth } : {},
        });
        const body = await res.json().catch(() => ({}));
        if (res.status === 404) {
            await this.prisma.deleteRequest.deleteMany({ where: { id: r.id } });
            throw new common_1.NotFoundException('العنصر غير موجود، ربما تم حذفه من قبل');
        }
        if (!res.ok)
            throw new common_1.HttpException(body, res.status);
        await this.prisma.deleteRequest.deleteMany({ where: { id: r.id } });
        return { ok: true };
    }
    async reject(uid) {
        const r = await this.find(uid);
        await this.prisma.deleteRequest.delete({ where: { id: r.id } });
        return { ok: true };
    }
    async find(uid) {
        const r = await this.prisma.deleteRequest.findUnique({ where: { uid } });
        if (!r)
            throw new common_1.NotFoundException('طلب الحذف غير موجود، ربما تمت الموافقة عليه أو رفضه');
        return r;
    }
};
exports.DeleteRequestsService = DeleteRequestsService;
exports.DeleteRequestsService = DeleteRequestsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DeleteRequestsService);
//# sourceMappingURL=delete-requests.service.js.map