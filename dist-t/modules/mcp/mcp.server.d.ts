import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { SessionUser } from '../../auth/auth-user';
import { EntryTools } from './tools/entry.tools';
import { GroupTools } from './tools/group.tools';
import { ReadTools } from './tools/read.tools';
import { ReportTools } from './tools/report.tools';
export declare class McpServerFactory {
    private readonly log;
    private readonly all;
    constructor(read: ReadTools, reports: ReportTools, entries: EntryTools, groups: GroupTools);
    create(user: SessionUser): McpServer;
    private call;
}
