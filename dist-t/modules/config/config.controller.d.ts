import { UpdateConfigDto } from './dto/config.dto';
import { AppConfigService } from './config.service';
export declare class AppConfigController {
    private service;
    constructor(service: AppConfigService);
    get(): import(".prisma/client").Prisma.Prisma__ConfigClient<{
        id: number;
        orderEmail: string;
        delayGraceDays: number;
        delayFeePerDay: number;
        salaryShippingPct: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(dto: UpdateConfigDto): import(".prisma/client").Prisma.Prisma__ConfigClient<{
        id: number;
        orderEmail: string;
        delayGraceDays: number;
        delayFeePerDay: number;
        salaryShippingPct: number;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
