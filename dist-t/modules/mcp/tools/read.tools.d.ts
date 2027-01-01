import { InvoicesService } from '../../invoices/invoices.service';
import { ManifestsService } from '../../manifests/manifests.service';
import { DriversService } from '../../drivers/drivers.service';
import { PartiesService } from '../../parties/parties.service';
import { ProductsService } from '../../products/products.service';
import { TreasuryService } from '../../treasury/treasury.service';
import { HiddenParties } from './hidden-parties';
import { McpTool } from './tool';
export declare class ReadTools {
    private parties;
    private invoices;
    private treasury;
    private products;
    private manifests;
    private drivers;
    private hidden;
    constructor(parties: PartiesService, invoices: InvoicesService, treasury: TreasuryService, products: ProductsService, manifests: ManifestsService, drivers: DriversService, hidden: HiddenParties);
    tools(): McpTool[];
    private partyTools;
    private invoiceTools;
    private treasuryTools;
    private productTools;
    private shippingTools;
}
