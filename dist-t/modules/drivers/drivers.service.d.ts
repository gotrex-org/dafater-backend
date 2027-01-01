import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateDriverDto, CreateDriverAdvanceDto, UpdateDriverDto } from './dto/drivers.dto';
import { DriversRepository } from './drivers.repository';
export declare class DriversService {
    private repo;
    constructor(repo: DriversRepository);
    findAll(q: PaginationQueryDto): Promise<import("../../common/pagination").Paginated<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        nationalId: string | null;
        phone2: string | null;
    }>>;
    findOne(id: string): import(".prisma/client").Prisma.Prisma__DriverClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        nationalId: string | null;
        phone2: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    create(dto: CreateDriverDto): import(".prisma/client").Prisma.Prisma__DriverClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        nationalId: string | null;
        phone2: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    upsertByName(name: string, data?: {
        nationalId?: string;
        phone?: string;
        vehicleNo?: string;
        vehicleLabel?: string;
        trailerNo?: string;
    }): import(".prisma/client").Prisma.Prisma__DriverClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        nationalId: string | null;
        phone2: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    update(id: string, dto: UpdateDriverDto): import(".prisma/client").Prisma.Prisma__DriverClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        nationalId: string | null;
        phone2: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    remove(id: string): import(".prisma/client").Prisma.Prisma__DriverClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        note: string | null;
        phone: string | null;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        nationalId: string | null;
        phone2: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    createAdvance(dto: CreateDriverAdvanceDto, createdById?: number): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        txId: number | null;
        driverName: string;
        amount: number;
    }>;
    listAdvances(driverName: string): import(".prisma/client").Prisma.PrismaPromise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        txId: number | null;
        driverName: string;
        amount: number;
    }[]>;
    deleteAdvance(uid: string): Promise<void>;
}
