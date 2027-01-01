"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ChargeTypesModule = void 0;
const common_1 = require("@nestjs/common");
const charge_types_controller_1 = require("./charge-types.controller");
const charge_types_service_1 = require("./charge-types.service");
let ChargeTypesModule = class ChargeTypesModule {
};
exports.ChargeTypesModule = ChargeTypesModule;
exports.ChargeTypesModule = ChargeTypesModule = __decorate([
    (0, common_1.Module)({ providers: [charge_types_service_1.ChargeTypesService], controllers: [charge_types_controller_1.ChargeTypesController] })
], ChargeTypesModule);
//# sourceMappingURL=charge-types.module.js.map