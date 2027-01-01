import { UpdateConfigDto } from './dto/config.dto';
import { AppConfigRepository } from './config.repository';
export declare class AppConfigService {
    private repo;
    constructor(repo: AppConfigRepository);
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
