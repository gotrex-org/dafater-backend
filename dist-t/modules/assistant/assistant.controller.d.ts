import { ChatDto } from './dto/assistant.dto';
import { AssistantService } from './assistant.service';
export declare class AssistantController {
    private service;
    constructor(service: AssistantService);
    status(): {
        configured: boolean;
    };
    chat(dto: ChatDto): Promise<{
        reply: string;
    }>;
}
