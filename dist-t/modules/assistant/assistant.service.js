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
exports.AssistantService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const reports_service_1 = require("../reports/reports.service");
const APP_OVERVIEW = `
برنامج "دفاتر" لمحاسبة تجارة الجملة (أبو شامة). الأقسام:
- لوحة التحكم، الإدخال اليومي (صرف وتوريد نقدية: عميل/مورد/مخزن/بضاعة/عهدة/تسوية حساب/تسوية نقدية)،
- الفواتير (بيع/شراء + ناولون/شاي/عمولة على الأصناف + البيع الخارجي + المرتجعات + الخصومات + فواتير وهمية)،
- كشوفات العربيات، كشف السائقين، الطلبيات، كشف الحساب (عملاء/موردين/عمولة/عهدة + أرصدة الحسابات)،
- المخازن، الخزنة، الإعدادات، سجل النشاط، تقرير اليوم (وجواه التقارير + التذكيرات).
`;
let AssistantService = class AssistantService {
    constructor(prisma, reports) {
        this.prisma = prisma;
        this.reports = reports;
    }
    isConfigured() {
        return !!process.env.ANTHROPIC_API_KEY;
    }
    async buildSnapshot() {
        const now = new Date();
        const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
        const [summary, pl, expenses, topClients, topSuppliers, topProducts, custody] = await Promise.all([
            this.reports.summary(from),
            this.reports.profitLoss(from),
            this.reports.expensesByCategory(from),
            this.reports.topParties('SALE', from, undefined, 5),
            this.reports.topParties('PURCHASE', from, undefined, 5),
            this.reports.topProducts(from, undefined, 5),
            this.reports.custodyBalances(),
        ]);
        const parties = await this.prisma.party.findMany({ select: { id: true, opening: true } });
        const agg = await this.prisma.transaction.groupBy({ by: ['partyId'], _sum: { debit: true, credit: true }, where: { partyId: { not: null } } });
        const byId = new Map(agg.map((a) => [a.partyId, (a._sum.debit || 0) - (a._sum.credit || 0)]));
        let receivable = 0, payable = 0;
        for (const p of parties) {
            const bal = (p.opening || 0) + (byId.get(p.id) || 0);
            if (bal > 0)
                receivable += bal;
            else
                payable += -bal;
        }
        return {
            الفترة: `من ${from} لحد النهارده`,
            المبيعات_والمشتريات: summary,
            ربح_وخسارة: pl,
            المصاريف_بالبنود: expenses,
            اكتر_عملاء: topClients,
            اكتر_موردين: topSuppliers,
            اكتر_اصناف: topProducts,
            العهد_المفتوحة: custody,
            اجمالي_مستحق_لك_عليهم: Math.round(receivable),
            اجمالي_مستحق_عليك_لهم: Math.round(payable),
        };
    }
    async chat(dto) {
        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
            return { reply: 'الشات لسه مش مفعّل — محتاج تحط مفتاح Anthropic API في إعدادات السيرفر (المتغيّر ANTHROPIC_API_KEY) وبعدها يشتغل على طول.' };
        }
        const model = process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5';
        const snapshot = await this.buildSnapshot().catch(() => null);
        const system = [
            'إنت مساعد ذكي لصاحب محل جملة اسمه "أبو شامة" وبيستخدم برنامج محاسبة اسمه "دفاتر".',
            'مهمتك: تساعده يفكّر في شغله، تحلّل أرقامه، تجاوب أسئلته بالعامية المصرية باختصار ووضوح، وتقترح تحسينات لما يطلب.',
            'اتكلم بالمصري، وبأرقام محددة من البيانات اللي قدامك، وماتخترعش أرقام مش موجودة.',
            'لو سألك عن تحسينات ممكنة في البرنامج نفسه، استعن بوصف الأقسام ده واقترح أفكار عملية:',
            APP_OVERVIEW,
            snapshot ? `أرقام شغله للشهر الحالي (JSON):\n${JSON.stringify(snapshot)}` : 'مافيش بيانات متاحة دلوقتي.',
        ].join('\n\n');
        const res = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
            body: JSON.stringify({
                model,
                max_tokens: 1500,
                system,
                messages: dto.messages.map((m) => ({ role: m.role, content: m.content })),
            }),
        });
        if (!res.ok) {
            const txt = await res.text().catch(() => '');
            return { reply: `حصل خطأ من خدمة الذكاء الاصطناعي (${res.status}). لو المشكلة في اسم الموديل غيّر المتغيّر ANTHROPIC_MODEL. التفاصيل: ${txt.slice(0, 300)}` };
        }
        const data = await res.json();
        const reply = (data?.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('\n').trim();
        return { reply: reply || 'مافيش رد.' };
    }
};
exports.AssistantService = AssistantService;
exports.AssistantService = AssistantService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService, reports_service_1.ReportsService])
], AssistantService);
//# sourceMappingURL=assistant.service.js.map