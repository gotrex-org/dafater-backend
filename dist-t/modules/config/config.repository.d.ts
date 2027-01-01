import { PrismaService } from '../../prisma/prisma.service';
import { UpdateConfigDto } from './dto/config.dto';
export declare class AppConfigRepository {
    private prisma;
    constructor(prisma: PrismaService);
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
