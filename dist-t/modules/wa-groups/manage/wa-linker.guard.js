"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WaLinkerGuard = void 0;
const common_1 = require("@nestjs/common");
const wa_access_1 = require("../wa-access");
let WaLinkerGuard = class WaLinkerGuard {
    canActivate(context) {
        if (!(0, wa_access_1.linksWa)(context.switchToHttp().getRequest().user))
            throw new common_1.ForbiddenException('لا توجد صلاحية لربط واتساب');
        return true;
    }
};
exports.WaLinkerGuard = WaLinkerGuard;
exports.WaLinkerGuard = WaLinkerGuard = __decorate([
    (0, common_1.Injectable)()
], WaLinkerGuard);
//# sourceMappingURL=wa-linker.guard.js.map