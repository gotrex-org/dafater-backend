import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { CreateUserDto, UpdateUserDto } from './dto/users.dto';
import { UsersService } from './users.service';
export declare class UsersController {
    private service;
    constructor(service: UsersService);
    findAll(q: PaginationQueryDto): Promise<{
        data: {
            pinHash: undefined;
            id: any;
            username: any;
            name: any;
            admin: any;
            isPrimary: any;
            views: any;
            ledgerPartyIds: any;
            treasuryIds: any;
            role: any;
            createdAt: any;
            lastSeenAt: any;
            online: boolean;
            party: {
                id: any;
                name: any;
            } | null;
        }[];
        meta: import("../../common/pagination").PageMeta;
    }>;
    create(dto: CreateUserDto, user: any): Promise<{
        id: any;
        username: any;
        name: any;
        admin: any;
        isPrimary: any;
        views: any;
        ledgerPartyIds: any;
        treasuryIds: any;
        role: any;
        createdAt: any;
        lastSeenAt: any;
        online: boolean;
        party: {
            id: any;
            name: any;
        } | null;
    }>;
    update(id: string, dto: UpdateUserDto, user: any): Promise<{
        id: any;
        username: any;
        name: any;
        admin: any;
        isPrimary: any;
        views: any;
        ledgerPartyIds: any;
        treasuryIds: any;
        role: any;
        createdAt: any;
        lastSeenAt: any;
        online: boolean;
        party: {
            id: any;
            name: any;
        } | null;
    }>;
    remove(id: string, user: any): Promise<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        partyId: number | null;
        role: import(".prisma/client").$Enums.UserRole;
        username: string | null;
        pinHash: string;
        admin: boolean;
        isPrimary: boolean;
        views: string[];
        ledgerPartyIds: string[];
        treasuryIds: string[];
        notifyTreasuryIds: string[];
        closeTreasuryIds: string[];
        recentCashTargets: string[];
        recentCategoryIds: string[];
        recentTreasuryIds: string[];
        tokenVersion: number;
        lastSeenAt: Date | null;
    }>;
}
