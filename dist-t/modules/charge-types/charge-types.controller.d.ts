import { ChargeTypeDto, UpdateChargeTypeDto } from './dto/charge-types.dto';
import { ChargeTypesService } from './charge-types.service';
export declare class ChargeTypesController {
    private service;
    constructor(service: ChargeTypesService);
    findAll(all?: string): import(".prisma/client").Prisma.PrismaPromise<({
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
    update(id: string, dto: UpdateChargeTypeDto): Promise<{
        id: number;
        uid: string;
        name: string;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
        sortOrder: number;
    }>;
    remove(id: string): Promise<{
        ok: boolean;
        archived: boolean;
    }>;
}
