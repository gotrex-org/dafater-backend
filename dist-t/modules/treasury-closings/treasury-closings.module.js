"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.TreasuryClosingsModule = void 0;
const common_1 = require("@nestjs/common");
const treasury_closings_controller_1 = require("./treasury-closings.controller");
const treasury_closings_service_1 = require("./treasury-closings.service");
let TreasuryClosingsModule = class TreasuryClosingsModule {
};
exports.TreasuryClosingsModule = TreasuryClosingsModule;
exports.TreasuryClosingsModule = TreasuryClosingsModule = __decorate([
    (0, common_1.Module)({ controllers: [treasury_closings_controller_1.TreasuryClosingsController], providers: [treasury_closings_service_1.TreasuryClosingsService] })
], TreasuryClosingsModule);
//# sourceMappingURL=treasury-closings.module.js.map