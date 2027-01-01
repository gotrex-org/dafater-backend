"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PushModule = void 0;
const common_1 = require("@nestjs/common");
const core_1 = require("@nestjs/core");
const notifications_controller_1 = require("./notifications.controller");
const notifications_service_1 = require("./notifications.service");
const party_notifier_1 = require("./party-notifier");
const push_controller_1 = require("./push.controller");
const push_dispatcher_1 = require("./push.dispatcher");
const push_service_1 = require("./push.service");
const request_tracker_1 = require("./request-tracker");
const watchers_sync_1 = require("./watchers.sync");
let PushModule = class PushModule {
};
exports.PushModule = PushModule;
exports.PushModule = PushModule = __decorate([
    (0, common_1.Module)({
        controllers: [push_controller_1.PushController, notifications_controller_1.NotificationsController],
        providers: [
            push_service_1.PushService, notifications_service_1.NotificationsService, party_notifier_1.PartyNotifier, push_dispatcher_1.PushDispatcher, request_tracker_1.RequestTracker, watchers_sync_1.WatchersSync,
            { provide: core_1.APP_INTERCEPTOR, useClass: request_tracker_1.RequestTrackerInterceptor },
        ],
    })
], PushModule);
//# sourceMappingURL=push.module.js.map