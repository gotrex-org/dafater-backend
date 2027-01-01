"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DailyTasksModule = void 0;
const common_1 = require("@nestjs/common");
const daily_tasks_controller_1 = require("./daily-tasks.controller");
const daily_tasks_service_1 = require("./daily-tasks.service");
let DailyTasksModule = class DailyTasksModule {
};
exports.DailyTasksModule = DailyTasksModule;
exports.DailyTasksModule = DailyTasksModule = __decorate([
    (0, common_1.Module)({ controllers: [daily_tasks_controller_1.DailyTasksController], providers: [daily_tasks_service_1.DailyTasksService] })
], DailyTasksModule);
//# sourceMappingURL=daily-tasks.module.js.map