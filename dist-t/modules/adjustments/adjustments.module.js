"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdjustmentsModule = void 0;
const common_1 = require("@nestjs/common");
const adjustments_repository_1 = require("./adjustments.repository");
const adjustments_service_1 = require("./adjustments.service");
const adjustments_controller_1 = require("./adjustments.controller");
let AdjustmentsModule = class AdjustmentsModule {
};
exports.AdjustmentsModule = AdjustmentsModule;
exports.AdjustmentsModule = AdjustmentsModule = __decorate([
    (0, common_1.Module)({ providers: [adjustments_repository_1.AdjustmentsRepository, adjustments_service_1.AdjustmentsService], controllers: [adjustments_controller_1.AdjustmentsController] })
], AdjustmentsModule);
//# sourceMappingURL=adjustments.module.js.map