import { GroupsService } from '../../wa-groups/manage/groups.service';
import { OutsideReader } from '../../wa-groups/read/outside-reader';
import { McpTool } from './tool';
export declare class GroupTools {
    private reader;
    private groups;
    constructor(reader: OutsideReader, groups: GroupsService);
    tools(): McpTool[];
}
