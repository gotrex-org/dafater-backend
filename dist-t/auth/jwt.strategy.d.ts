import { ConfigService } from '@nestjs/config';
import { Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
export interface JwtPayload {
    sub: string;
    name: string;
    admin: boolean;
    ver: number;
    role?: string;
    sid?: string;
}
declare const JwtStrategy_base: new (...args: any[]) => Strategy;
export declare class JwtStrategy extends JwtStrategy_base {
    private prisma;
    constructor(prisma: PrismaService, config: ConfigService);
    validate(payload: JwtPayload): Promise<{
        id: string;
        intId: number;
        name: string;
        admin: boolean;
        isPrimary: boolean;
        views: string[];
        ledgerPartyIds: string[];
        treasuryIds: string[];
        notifyTreasuryIds: string[];
        closeTreasuryIds: string[];
        role: import(".prisma/client").$Enums.UserRole;
        partyId: string | undefined;
        partyIntId: number | undefined;
        partyName: string | undefined;
        settlementLinked: boolean;
        seesTasks: boolean;
        linksWa: boolean;
        sid: string;
    }>;
}
export {};
