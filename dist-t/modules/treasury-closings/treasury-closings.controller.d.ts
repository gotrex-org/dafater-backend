import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateClosingDto } from './dto/treasury-closings.dto';
import { TreasuryClosingsService } from './treasury-closings.service';
export declare class TreasuryClosingsController {
    private service;
    constructor(service: TreasuryClosingsService);
    status(user: any): Promise<{
        otherEffect: number;
        changes: {
            kind: import("./closing-changes").ChangeKind;
            at: Date;
            delta: number;
            date: string;
            text: string;
            actor: string | null;
        }[];
        cashIn: number;
        cashOut: number;
        oldEffect: number;
        treasuryId: string;
        name: string;
        currency: string;
        balance: number;
        seen: string;
        last: {
            system: number;
            actual: number;
            note: string | null;
            createdAt: Date;
        } | null;
    }[]>;
    history(q: PaginationQueryDto, user: any): Promise<import("../../common/pagination").Paginated<unknown>>;
    close(dto: CreateClosingDto, user: any): Promise<{
        uid: string;
        createdAt: Date;
        actual: number;
        system: number;
    }>;
}
