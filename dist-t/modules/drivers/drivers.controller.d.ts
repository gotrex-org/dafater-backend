import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { DriversService } from './drivers.service';
import { CreateDriverDto, CreateDriverAdvanceDto, UpdateDriverDto } from './dto/drivers.dto';
export declare class DriversController {
    private service;
    constructor(service: DriversService);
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
    createAdvance(dto: CreateDriverAdvanceDto, user: any): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        txId: number | null;
        driverName: string;
        amount: number;
    }>;
    listAdvances(name: string): import(".prisma/client").Prisma.PrismaPromise<{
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
}
