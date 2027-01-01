"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DriverTripsModule = void 0;
const common_1 = require("@nestjs/common");
const driver_trips_repository_1 = require("./driver-trips.repository");
const driver_trips_service_1 = require("./driver-trips.service");
const driver_trips_controller_1 = require("./driver-trips.controller");
const drivers_module_1 = require("../drivers/drivers.module");
const config_module_1 = require("../config/config.module");
let DriverTripsModule = class DriverTripsModule {
};
exports.DriverTripsModule = DriverTripsModule;
exports.DriverTripsModule = DriverTripsModule = __decorate([
    (0, common_1.Module)({
        imports: [drivers_module_1.DriversModule, config_module_1.AppConfigModule],
        providers: [driver_trips_repository_1.DriverTripsRepository, driver_trips_service_1.DriverTripsService],
        controllers: [driver_trips_controller_1.DriverTripsController],
    })
], DriverTripsModule);
//# sourceMappingURL=driver-trips.module.js.map