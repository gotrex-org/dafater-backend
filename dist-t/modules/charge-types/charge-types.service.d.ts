import { PrismaService } from '../../prisma/prisma.service';
import { ChargeTypeDto, UpdateChargeTypeDto } from './dto/charge-types.dto';
export declare class ChargeTypesService {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(includeHidden?: boolean): import(".prisma/client").Prisma.PrismaPromise<({
        _count: {
            charges: number;
        };
    } & {
        id: number;
        uid: string;
        name: string;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
        sortOrder: number;
    })[]>;
    create(dto: ChargeTypeDto): Promise<{
        id: number;
        uid: string;
        name: string;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
        sortOrder: number;
    }>;
    update(uid: string, dto: UpdateChargeTypeDto): Promise<{
        id: number;
        uid: string;
        name: string;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
        sortOrder: number;
    }>;
    remove(uid: string): Promise<{
        ok: boolean;
        archived: boolean;
    }>;
}
