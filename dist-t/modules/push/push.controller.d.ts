import { SubscribeDto, UnsubscribeDto } from './dto/push.dto';
import { PushService } from './push.service';
export declare class PushController {
    private service;
    constructor(service: PushService);
    key(): Promise<{
        key: string;
    }>;
    subscribe(dto: SubscribeDto, user: any, ua?: string): Promise<{
        ok: boolean;
    }>;
    unsubscribe(dto: UnsubscribeDto, user: any): Promise<{
        ok: boolean;
    }>;
}
