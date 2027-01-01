import type { Response } from 'express';
import { WaLinkService } from '../link/wa-link.service';
import { GroupMessagesDto, LinkDto, NoteDto, PeriodDto, ReadingDto, RecordDto, SaveReadingDto, AddGroupDto, UpdateGroupDto } from './dto';
import { GroupsService } from './groups.service';
import { TeachService } from './teach.service';
export declare class WaGroupsController {
    private link;
    private groups;
    private teach;
    constructor(link: WaLinkService, groups: GroupsService, teach: TeachService);
    status(user: any): Promise<{
        linked: boolean;
        phone: string | null;
        lastSyncAt: Date | null;
        nextSyncAt: Date | null;
        lastError: string | null;
        phase: "qr" | "idle" | "connecting" | "syncing";
        group: string | null;
        browser: boolean;
        qr: string | null;
        code: string | null;
        waiting: number;
        reader: boolean;
        readerError: string | null;
        reading: boolean;
    }>;
    start(dto: LinkDto): Promise<void>;
    cancel(): void;
    unlink(): Promise<void>;
    sync(): Promise<void>;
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
    add(dto: AddGroupDto): Promise<void>;
    remove(id: string): Promise<void>;
    update(id: string, dto: UpdateGroupDto): Promise<void>;
    summary(id: string, q: PeriodDto): Promise<{
        items: {
            item: string;
            unit: string | null;
            in: number;
            out: number;
        }[];
        movements: {
            state: import("./compare").State;
            record: Pick<import("./compare").Recorded, "uid" | "type" | "no" | "day" | "qty"> | null;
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
    messages(id: string, q: GroupMessagesDto): Promise<{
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
    rules(id: string): Promise<{
        uid: string;
        createdAt: Date;
        kind: import(".prisma/client").$Enums.WaRuleKind;
        text: string;
    }[]>;
    note(id: string, dto: NoteDto): Promise<void>;
    forget(id: string, rule: string): Promise<void>;
    reread(id: string): Promise<{
        count: number;
    }>;
    message(id: string): Promise<Omit<{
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
    suggest(id: string, dto: ReadingDto): Promise<{
        key: string;
        text: string;
    }[]>;
    save(id: string, dto: SaveReadingDto): Promise<{
        learned: string[];
        updated: number;
    }>;
    record(id: string, dto: RecordDto): Promise<void>;
    unrecord(id: string): Promise<void>;
    media(id: string, res: Response): Promise<void>;
}
