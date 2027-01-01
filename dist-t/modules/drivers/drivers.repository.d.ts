import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateDriverDto, CreateDriverAdvanceDto, UpdateDriverDto } from './dto/drivers.dto';
export declare class DriversRepository {
    private prisma;
    constructor(prisma: PrismaService);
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
    findOne(uid: string): import(".prisma/client").Prisma.Prisma__DriverClient<{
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
    update(uid: string, dto: UpdateDriverDto): import(".prisma/client").Prisma.Prisma__DriverClient<{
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
    remove(uid: string): import(".prisma/client").Prisma.Prisma__DriverClient<{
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
}
