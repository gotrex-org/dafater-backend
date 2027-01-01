import { ReportsService } from '../../reports/reports.service';
import { McpTool } from './tool';
export declare class ReportTools {
    private reports;
    constructor(reports: ReportsService);
    tools(): McpTool[];
    private load;
}
