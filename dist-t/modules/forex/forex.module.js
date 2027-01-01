"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ForexModule = void 0;
const common_1 = require("@nestjs/common");
const prisma_module_1 = require("../../prisma/prisma.module");
const forex_repository_1 = require("./forex.repository");
const forex_controller_1 = require("./forex.controller");
const forex_service_1 = require("./forex.service");
let ForexModule = class ForexModule {
};
exports.ForexModule = ForexModule;
exports.ForexModule = ForexModule = __decorate([
    (0, common_1.Module)({
        imports: [prisma_module_1.PrismaModule],
        controllers: [forex_controller_1.ForexController],
        providers: [forex_repository_1.ForexRepository, forex_service_1.ForexService],
    })
], ForexModule);
//# sourceMappingURL=forex.module.js.map