import { RawBodyRequest } from '@nestjs/common';
import type { Request, Response } from 'express';
import { WhatsAppIngestService } from './whatsapp-ingest.service';
import { WhatsAppMediaService } from './whatsapp-media.service';
export declare class WhatsAppWebhookController {
    private ingest;
    private media;
    private readonly logger;
    constructor(ingest: WhatsAppIngestService, media: WhatsAppMediaService);
    verify(req: Request, res: Response): void;
    receive(req: RawBodyRequest<Request>, res: Response): Promise<void>;
}
