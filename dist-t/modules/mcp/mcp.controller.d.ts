import type { Request, Response } from 'express';
import { McpServerFactory } from './mcp.server';
export declare class McpController {
    private factory;
    constructor(factory: McpServerFactory);
    handle(req: Request, res: Response, user: any): Promise<void>;
    stream(res: Response): void;
    end(res: Response): void;
    private notAllowed;
}
