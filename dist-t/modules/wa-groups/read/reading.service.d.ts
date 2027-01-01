import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import type { WaGroup } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { ClaudeReader, type GroupContext, type ReadMessage, type ReadResult } from './reader';
import { type ProductRef, type RuleData } from './rules';
export declare const WAITING: {
    revoked: false;
    corrected: false;
};
export declare function withoutReader(m: {
    type: string;
    text: string | null;
    typed: string | null;
    mediaMime: string | null;
    mediaError: string | null;
    size: number;
}): {
    question: string | null;
} | null;
export declare class ReadingService implements OnModuleInit, OnModuleDestroy {
    private prisma;
    private readonly logger;
    reader: ClaudeReader;
    lastError: string | null;
    busy: boolean;
    private again;
    private timer?;
    constructor(prisma: PrismaService);
    get configured(): boolean;
    onModuleInit(): void;
    onModuleDestroy(): void;
    kick(): void;
    private drain;
    products(): Promise<ProductRef[]>;
    rules(groupId: number): Promise<RuleData[]>;
    context(g: WaGroup, warehouse: string | null): Promise<GroupContext>;
    next(groupId: number, o: {
        tried?: number[];
        take: number;
        bytes: number;
        each?: number;
        retry?: boolean;
        pdf: boolean;
    }): Promise<number[]>;
    load(groupId: number, ids: number[]): Promise<{
        rows: ({
            file: {
                data: Buffer;
                size: number;
                messageId: number;
            } | null;
        } & {
            id: number;
            uid: string;
            createdAt: Date;
            type: string;
            groupId: number;
            goods: boolean;
            text: string | null;
            docNo: string | null;
            docDate: string | null;
            docTotal: number | null;
            question: string | null;
            waId: string;
            senderName: string | null;
            fromMe: boolean;
            typed: string | null;
            sentAt: Date;
            edited: boolean;
            revoked: boolean;
            readStatus: import(".prisma/client").$Enums.WaReadStatus;
            attempts: number;
            corrected: boolean;
            mediaMime: string | null;
            mediaName: string | null;
            mediaError: string | null;
        })[];
        before: ReadMessage[];
        list: ReadMessage[];
    }>;
    private group;
    private batch;
    apply(context: GroupContext, rows: {
        id: number;
        sentAt: Date;
    }[], results: ReadResult[]): Promise<number[]>;
    private write;
    digest(context: GroupContext, groupId: number, day: string): Promise<void>;
}
