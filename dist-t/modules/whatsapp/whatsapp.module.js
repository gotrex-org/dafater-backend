"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.WhatsAppModule = void 0;
const common_1 = require("@nestjs/common");
const whatsapp_inbox_controller_1 = require("./inbox/whatsapp-inbox.controller");
const whatsapp_inbox_service_1 = require("./inbox/whatsapp-inbox.service");
const whatsapp_reader_service_1 = require("./inbox/whatsapp-reader.service");
const whatsapp_sections_service_1 = require("./inbox/whatsapp-sections.service");
const whatsapp_ingest_service_1 = require("./receive/whatsapp-ingest.service");
const whatsapp_media_service_1 = require("./receive/whatsapp-media.service");
const whatsapp_webhook_controller_1 = require("./receive/whatsapp-webhook.controller");
let WhatsAppModule = class WhatsAppModule {
};
exports.WhatsAppModule = WhatsAppModule;
exports.WhatsAppModule = WhatsAppModule = __decorate([
    (0, common_1.Module)({
        controllers: [whatsapp_webhook_controller_1.WhatsAppWebhookController, whatsapp_inbox_controller_1.WhatsAppInboxController],
        providers: [whatsapp_ingest_service_1.WhatsAppIngestService, whatsapp_media_service_1.WhatsAppMediaService, whatsapp_reader_service_1.WhatsAppReaderService, whatsapp_inbox_service_1.WhatsAppInboxService, whatsapp_sections_service_1.WhatsAppSectionsService],
        exports: [whatsapp_reader_service_1.WhatsAppReaderService],
    })
], WhatsAppModule);
//# sourceMappingURL=whatsapp.module.js.map