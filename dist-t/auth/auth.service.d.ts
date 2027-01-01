import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
export declare class AuthService {
    private prisma;
    private jwt;
    constructor(prisma: PrismaService, jwt: JwtService);
    heartbeat(uid: string): Promise<{
        ok: boolean;
    }>;
    staffNames(): Promise<string[]>;
    listLoginUsers(): Promise<{
        uid: string;
        name: string;
        admin: boolean;
    }[]>;
    logout(sid: string | undefined): Promise<{
        ok: boolean;
    }>;
    login(dto: LoginDto, userAgent?: string): Promise<{
        token: string;
        user: {
            partyId?: string | undefined;
            partyName?: string | undefined;
            id: string;
            name: string;
            admin: boolean;
            isPrimary: boolean;
            views: string[];
            ledgerPartyIds: string[];
            treasuryIds: string[];
            notifyTreasuryIds: string[];
            closeTreasuryIds: string[];
            role: import(".prisma/client").$Enums.UserRole;
            settlementLinked: boolean;
            seesTasks: boolean;
            linksWa: boolean;
        };
    }>;
}
