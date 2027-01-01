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
exports.RequestTrackerInterceptor = exports.RequestTracker = void 0;
const common_1 = require("@nestjs/common");
const operators_1 = require("rxjs/operators");
const SKIP = new Set(['auth', 'push', 'notifications', 'treasury-closings', 'assistant', 'whatsapp', 'mcp']);
const KEEP_MS = 5 * 60_000;
let RequestTracker = class RequestTracker {
    constructor() {
        this.items = [];
        this.seq = 0;
    }
    begin(userName, now = Date.now(), userId) {
        this.items = this.items.filter((r) => r.end === null || now - r.end < KEEP_MS);
        const r = { id: ++this.seq, userName, userId, start: now, end: null };
        this.items.push(r);
        return r;
    }
    finish(r, now = Date.now()) {
        r.end = now;
    }
    during(at) {
        return this.items.filter((r) => r.start <= at && (r.end === null || r.end >= at));
    }
};
exports.RequestTracker = RequestTracker;
exports.RequestTracker = RequestTracker = __decorate([
    (0, common_1.Injectable)()
], RequestTracker);
let RequestTrackerInterceptor = class RequestTrackerInterceptor {
    constructor(tracker) {
        this.tracker = tracker;
    }
    intercept(ctx, next) {
        const req = ctx.switchToHttp().getRequest();
        const section = String(req.path ?? '').split('/').filter((s) => s && s !== 'api')[0];
        if (req.method === 'GET' || SKIP.has(section))
            return next.handle();
        const r = this.tracker.begin(req.user?.name, Date.now(), req.user?.intId);
        return next.handle().pipe((0, operators_1.finalize)(() => this.tracker.finish(r)));
    }
};
exports.RequestTrackerInterceptor = RequestTrackerInterceptor;
exports.RequestTrackerInterceptor = RequestTrackerInterceptor = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [RequestTracker])
], RequestTrackerInterceptor);
//# sourceMappingURL=request-tracker.js.map