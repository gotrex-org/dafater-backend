"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.McpModule = void 0;
const common_1 = require("@nestjs/common");
const drivers_module_1 = require("../drivers/drivers.module");
const invoices_module_1 = require("../invoices/invoices.module");
const manifests_module_1 = require("../manifests/manifests.module");
const parties_module_1 = require("../parties/parties.module");
const products_module_1 = require("../products/products.module");
const reports_module_1 = require("../reports/reports.module");
const transactions_module_1 = require("../transactions/transactions.module");
const treasury_module_1 = require("../treasury/treasury.module");
const wa_groups_module_1 = require("../wa-groups/wa-groups.module");
const entries_controller_1 = require("./entries/entries.controller");
const entries_service_1 = require("./entries/entries.service");
const mcp_controller_1 = require("./mcp.controller");
const mcp_guard_1 = require("./mcp.guard");
const mcp_server_1 = require("./mcp.server");
const oauth_controller_1 = require("./oauth.controller");
const oauth_service_1 = require("./oauth.service");
const entry_tools_1 = require("./tools/entry.tools");
const group_tools_1 = require("./tools/group.tools");
const hidden_parties_1 = require("./tools/hidden-parties");
const read_tools_1 = require("./tools/read.tools");
const report_tools_1 = require("./tools/report.tools");
let McpModule = class McpModule {
};
exports.McpModule = McpModule;
exports.McpModule = McpModule = __decorate([
    (0, common_1.Module)({
        imports: [parties_module_1.PartiesModule, invoices_module_1.InvoicesModule, treasury_module_1.TreasuryModule, products_module_1.ProductsModule, manifests_module_1.ManifestsModule, drivers_module_1.DriversModule, reports_module_1.ReportsModule, transactions_module_1.TransactionsModule, wa_groups_module_1.WaGroupsModule],
        providers: [oauth_service_1.OauthService, mcp_guard_1.McpGuard, hidden_parties_1.HiddenParties, read_tools_1.ReadTools, report_tools_1.ReportTools, entries_service_1.EntriesService, entry_tools_1.EntryTools, group_tools_1.GroupTools, mcp_server_1.McpServerFactory],
        controllers: [oauth_controller_1.OauthDiscoveryController, oauth_controller_1.OauthController, mcp_controller_1.McpController, entries_controller_1.EntriesController],
    })
], McpModule);
//# sourceMappingURL=mcp.module.js.map