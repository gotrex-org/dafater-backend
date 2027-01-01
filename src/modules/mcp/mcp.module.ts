import { Module } from '@nestjs/common';
import { DriversModule } from '../drivers/drivers.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { ManifestsModule } from '../manifests/manifests.module';
import { PartiesModule } from '../parties/parties.module';
import { ProductsModule } from '../products/products.module';
import { ReportsModule } from '../reports/reports.module';
import { TransactionsModule } from '../transactions/transactions.module';
import { TreasuryModule } from '../treasury/treasury.module';
import { WaGroupsModule } from '../wa-groups/wa-groups.module';
import { EntriesController } from './entries/entries.controller';
import { EntriesService } from './entries/entries.service';
import { McpController } from './mcp.controller';
import { McpGuard } from './mcp.guard';
import { McpServerFactory } from './mcp.server';
import { OauthController, OauthDiscoveryController } from './oauth.controller';
import { OauthService } from './oauth.service';
import { EntryTools } from './tools/entry.tools';
import { GroupTools } from './tools/group.tools';
import { HiddenParties } from './tools/hidden-parties';
import { ReadTools } from './tools/read.tools';
import { ReportTools } from './tools/report.tools';

/** ربط Claude بدفاتر: قراءة بصلاحيات المستخدم، وتجهيز حركات يؤكدها هو من دفاتر. */
@Module({
  imports: [PartiesModule, InvoicesModule, TreasuryModule, ProductsModule, ManifestsModule, DriversModule, ReportsModule, TransactionsModule, WaGroupsModule],
  providers: [OauthService, McpGuard, HiddenParties, ReadTools, ReportTools, EntriesService, EntryTools, GroupTools, McpServerFactory],
  controllers: [OauthDiscoveryController, OauthController, McpController, EntriesController],
})
export class McpModule {}
