"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.HttpExceptionFilter = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const arMessages = __importStar(require("../../i18n/errors.ar.json"));
const enMessages = __importStar(require("../../i18n/errors.en.json"));
const MESSAGES = {
    ar: arMessages,
    en: enMessages,
};
function resolveLang(req) {
    const header = (req.headers['accept-language'] || '').toLowerCase();
    if (header.startsWith('en'))
        return 'en';
    return 'ar';
}
function translate(map, key, statusCode) {
    if (key && map[key])
        return map[key];
    if (key)
        return key;
    const fallback = map[`http.${statusCode}`];
    return fallback || `HTTP ${statusCode}`;
}
const MODEL_NOT_FOUND_KEY = {
    Party: 'Party not found',
    TreasuryAccount: 'Treasury not found',
    Warehouse: 'Warehouse not found',
    Product: 'Product not found',
    User: 'User not found',
    ExpenseCategory: 'Category not found',
    Deal: 'Deal not found',
    Invoice: 'Invoice not found',
    Manifest: 'Manifest not found',
    Driver: 'Driver not found',
    Transaction: 'Transaction not found',
};
function missingModelKey(exception) {
    const cause = exception.meta?.cause;
    const modelName = cause?.match(/'(\w+)' record/)?.[1];
    return modelName ? MODEL_NOT_FOUND_KEY[modelName] : undefined;
}
const IN_USE_BY_LABEL = {
    Invoice: { ar: 'فواتير', en: 'invoices' },
    InvoiceItem: { ar: 'فواتير', en: 'invoices' },
    Deal: { ar: 'صفقات', en: 'deals' },
    DealItem: { ar: 'صفقات', en: 'deals' },
    Loan: { ar: 'عاريات', en: 'loans' },
};
function inUseByLabel(exception, lang) {
    const fieldName = exception.meta?.field_name;
    const referencingModel = fieldName?.match(/^(\w+?)_/)?.[1];
    const entry = referencingModel ? IN_USE_BY_LABEL[referencingModel] : undefined;
    return entry?.[lang] ?? entry?.ar;
}
let HttpExceptionFilter = class HttpExceptionFilter {
    constructor() {
        this.logger = new common_1.Logger('ExceptionFilter');
    }
    catch(exception, host) {
        const ctx = host.switchToHttp();
        const res = ctx.getResponse();
        const req = ctx.getRequest();
        const lang = resolveLang(req);
        const map = MESSAGES[lang] ?? MESSAGES['ar'];
        const short = String(exception?.message ?? '').match(/TREASURY_SHORT\|([^|]*)\|([^|]*)\|([^|]*)\|(\w+)/);
        if (short) {
            const [, name, date, bal, currency] = short;
            const amount = Number(bal).toLocaleString('en-US', { maximumFractionDigits: 2 });
            const cur = currency === 'USD' ? '$' : 'ج.م';
            res.status(common_1.HttpStatus.BAD_REQUEST).json({
                statusCode: common_1.HttpStatus.BAD_REQUEST,
                message: `رصيد الخزنة «${name}» لا يكفي. الرصيد يصبح ${amount} ${cur} في يوم ${date}`,
            });
            return;
        }
        if (exception instanceof client_1.Prisma.PrismaClientKnownRequestError) {
            if (exception.code === 'P2003' && req.method === 'DELETE') {
                this.logger.warn(`${req.method} ${req.originalUrl} -> P2003 (in use): ${exception.message} | meta=${JSON.stringify(exception.meta)}`);
                const label = inUseByLabel(exception, lang);
                const message = label
                    ? (lang === 'en' ? `Cannot delete — this item is still used in existing ${label}` : `لا يمكن الحذف — هذا العنصر مستخدم في ${label} سابقة`)
                    : translate(map, 'Cannot delete: in use', common_1.HttpStatus.BAD_REQUEST);
                res.status(common_1.HttpStatus.BAD_REQUEST).json({ statusCode: common_1.HttpStatus.BAD_REQUEST, message });
                return;
            }
            if (exception.code === 'P2025' || exception.code === 'P2003') {
                this.logger.warn(`${req.method} ${req.originalUrl} -> ${exception.code}: ${exception.message} | meta=${JSON.stringify(exception.meta)} | body=${JSON.stringify(req.body)}`);
                const key = missingModelKey(exception) || 'Related record not found';
                res.status(common_1.HttpStatus.BAD_REQUEST).json({
                    statusCode: common_1.HttpStatus.BAD_REQUEST,
                    message: translate(map, key, common_1.HttpStatus.BAD_REQUEST),
                });
                return;
            }
            if (exception.code === 'P2002') {
                this.logger.warn(`${req.method} ${req.originalUrl} -> P2002: ${exception.message} | meta=${JSON.stringify(exception.meta)}`);
                res.status(common_1.HttpStatus.CONFLICT).json({
                    statusCode: common_1.HttpStatus.CONFLICT,
                    message: translate(map, '', common_1.HttpStatus.CONFLICT),
                });
                return;
            }
        }
        const statusCode = exception instanceof common_1.HttpException
            ? exception.getStatus()
            : common_1.HttpStatus.INTERNAL_SERVER_ERROR;
        if (statusCode === common_1.HttpStatus.INTERNAL_SERVER_ERROR) {
            const err = exception;
            this.logger.error(`${req.method} ${req.originalUrl} -> unhandled ${err?.name || typeof exception}: ${err?.message} | body=${JSON.stringify(req.body)}`, err?.stack);
        }
        let rawMessage;
        if (exception instanceof common_1.HttpException) {
            const body = exception.getResponse();
            if (typeof body === 'string') {
                rawMessage = body;
            }
            else if (typeof body === 'object' && body !== null) {
                const b = body;
                if (Array.isArray(b.message)) {
                    rawMessage = b.message.join('، ');
                }
                else {
                    rawMessage = b.message || b.error || '';
                }
            }
            else {
                rawMessage = String(body);
            }
        }
        else {
            rawMessage = '';
        }
        const message = translate(map, rawMessage, statusCode);
        const extra = {};
        if (statusCode === common_1.HttpStatus.CONFLICT && exception instanceof common_1.HttpException) {
            const b = exception.getResponse();
            if (b && typeof b === 'object')
                for (const k of ['canCascade', 'canArchive', 'related'])
                    if (k in b)
                        extra[k] = b[k];
        }
        res.status(statusCode).json({ statusCode, message, ...extra });
    }
};
exports.HttpExceptionFilter = HttpExceptionFilter;
exports.HttpExceptionFilter = HttpExceptionFilter = __decorate([
    (0, common_1.Catch)()
], HttpExceptionFilter);
//# sourceMappingURL=http-exception.filter.js.map