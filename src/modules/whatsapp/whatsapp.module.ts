import { Module } from '@nestjs/common';
import { WhatsAppInboxController } from './inbox/whatsapp-inbox.controller';
import { WhatsAppInboxService } from './inbox/whatsapp-inbox.service';
import { WhatsAppReaderService } from './inbox/whatsapp-reader.service';
import { WhatsAppSectionsService } from './inbox/whatsapp-sections.service';
import { WhatsAppIngestService } from './receive/whatsapp-ingest.service';
import { WhatsAppMediaService } from './receive/whatsapp-media.service';
import { WhatsAppWebhookController } from './receive/whatsapp-webhook.controller';

/** receive: استقبال وحفظ · inbox: قراءة ومراجعة. لا علاقة للاثنين بالفواتير أو المخزون. */
@Module({
  controllers: [WhatsAppWebhookController, WhatsAppInboxController],
  providers: [WhatsAppIngestService, WhatsAppMediaService, WhatsAppReaderService, WhatsAppInboxService, WhatsAppSectionsService],
  exports: [WhatsAppReaderService],
})
export class WhatsAppModule {}
