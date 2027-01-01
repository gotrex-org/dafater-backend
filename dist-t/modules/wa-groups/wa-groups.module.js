"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WaGroupsModule = void 0;
const common_1 = require("@nestjs/common");
const wa_link_service_1 = require("./link/wa-link.service");
const groups_service_1 = require("./manage/groups.service");
const teach_service_1 = require("./manage/teach.service");
const wa_groups_controller_1 = require("./manage/wa-groups.controller");
const outside_reader_1 = require("./read/outside-reader");
const reading_service_1 = require("./read/reading.service");
const ingest_service_1 = require("./receive/ingest.service");
let WaGroupsModule = class WaGroupsModule {
};
exports.WaGroupsModule = WaGroupsModule;
exports.WaGroupsModule = WaGroupsModule = __decorate([
    (0, common_1.Module)({ controllers: [wa_groups_controller_1.WaGroupsController], providers: [wa_link_service_1.WaLinkService, ingest_service_1.IngestService, reading_service_1.ReadingService, groups_service_1.GroupsService, teach_service_1.TeachService, outside_reader_1.OutsideReader], exports: [outside_reader_1.OutsideReader, groups_service_1.GroupsService] })
], WaGroupsModule);
//# sourceMappingURL=wa-groups.module.js.map