import { PrismaService } from '../../../prisma/prisma.service';
import { WaLinkService } from '../link/wa-link.service';
import { ReadingService } from '../read/reading.service';
import { type Recorded } from './compare';
import type { GroupMessagesDto, PeriodDto, UpdateGroupDto } from './dto';
export declare class GroupsService {
    private prisma;
    private link;
    private reading;
    constructor(prisma: PrismaService, link: WaLinkService, reading: ReadingService);
    find(uid: string): Promise<{
        warehouse: {
            id: number;
            uid: string;
            name: string;
        } | null;
    } & {
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        warehouseId: number | null;
        status: import(".prisma/client").$Enums.WaGroupStatus;
        active: boolean;
        instructions: string;
        similar: string[];
        readAt: Date | null;
        recordIn: import(".prisma/client").$Enums.WaRecordType;
        recordOut: import(".prisma/client").$Enums.WaRecordType;
    }>;
    list(): Promise<{
        messages: number;
        lastAt: Date | null;
        open: number;
        review: number;
        digest: {
            day: string;
            text: string;
        } | null;
        warehouse: {
            uid: string;
            name: string;
        } | null;
        id: number;
        uid: string;
        name: string;
        warehouseId: number | null;
        status: import(".prisma/client").$Enums.WaGroupStatus;
        instructions: string;
        similar: string[];
        readAt: Date | null;
        recordIn: import(".prisma/client").$Enums.WaRecordType;
        recordOut: import(".prisma/client").$Enums.WaRecordType;
    }[]>;
    add(raw: string): Promise<void>;
    remove(uid: string): Promise<void>;
    private free;
    update(uid: string, dto: UpdateGroupDto): Promise<void>;
    messages(uid: string, q: GroupMessagesDto): Promise<{
        hasMore: boolean;
        data: (Omit<{
            id: number;
            uid: string;
            type: string;
            goods: boolean;
            movements: {
                uid: string;
                product: {
                    uid: string;
                    name: string;
                } | null;
                qty: number;
                price: number | null;
                unit: string | null;
                vehicleNo: string | null;
                partyName: string | null;
                direction: import(".prisma/client").$Enums.WaDirection;
                rawItem: string;
                rawQty: number;
                rawUnit: string | null;
                item: string;
                recordType: import(".prisma/client").$Enums.WaRecordType | null;
                recordUid: string | null;
            }[];
            text: string | null;
            docNo: string | null;
            docDate: string | null;
            docTotal: number | null;
            file: {
                size: number;
            } | null;
            question: string | null;
            senderName: string | null;
            fromMe: boolean;
            typed: string | null;
            sentAt: Date;
            edited: boolean;
            revoked: boolean;
            readStatus: import(".prisma/client").$Enums.WaReadStatus;
            corrected: boolean;
            mediaMime: string | null;
            mediaName: string | null;
            mediaError: string | null;
        }, "id" | "file"> & {
            hasFile: boolean;
            sameDoc: Date | null;
        })[];
    }>;
    message(uid: string): Promise<Omit<{
        id: number;
        uid: string;
        type: string;
        goods: boolean;
        movements: {
            uid: string;
            product: {
                uid: string;
                name: string;
            } | null;
            qty: number;
            price: number | null;
            unit: string | null;
            vehicleNo: string | null;
            partyName: string | null;
            direction: import(".prisma/client").$Enums.WaDirection;
            rawItem: string;
            rawQty: number;
            rawUnit: string | null;
            item: string;
            recordType: import(".prisma/client").$Enums.WaRecordType | null;
            recordUid: string | null;
        }[];
        text: string | null;
        docNo: string | null;
        docDate: string | null;
        docTotal: number | null;
        file: {
            size: number;
        } | null;
        question: string | null;
        senderName: string | null;
        fromMe: boolean;
        typed: string | null;
        sentAt: Date;
        edited: boolean;
        revoked: boolean;
        readStatus: import(".prisma/client").$Enums.WaReadStatus;
        corrected: boolean;
        mediaMime: string | null;
        mediaName: string | null;
        mediaError: string | null;
    }, "id" | "file"> & {
        hasFile: boolean;
        sameDoc: Date | null;
    }>;
    private readonly shape;
    private views;
    file(uid: string): Promise<{
        data: Buffer<ArrayBuffer>;
        mime: string | null;
        name: string | null;
    }>;
    summary(uid: string, { from, to }: PeriodDto): Promise<{
        items: {
            item: string;
            unit: string | null;
            in: number;
            out: number;
        }[];
        movements: {
            state: import("./compare").State;
            record: Pick<Recorded, "uid" | "type" | "no" | "day" | "qty"> | null;
            uid: string;
            product: {
                uid: string;
                name: string;
            } | null;
            qty: number;
            price: number | null;
            unit: string | null;
            vehicleNo: string | null;
            partyName: string | null;
            direction: import(".prisma/client").$Enums.WaDirection;
            rawItem: string;
            rawQty: number;
            rawUnit: string | null;
            item: string;
            recordType: import(".prisma/client").$Enums.WaRecordType | null;
            recordUid: string | null;
            message: {
                uid: string;
                senderName: string | null;
                sentAt: Date;
                readStatus: import(".prisma/client").$Enums.WaReadStatus;
            };
        }[];
        digests: {
            text: string;
            day: string;
        }[];
        unclear: number;
        waiting: number;
        messages: number;
    }>;
    private recorded;
}
