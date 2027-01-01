import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
export declare class AuthController {
    private auth;
    constructor(auth: AuthService);
    loginUsers(): Promise<{
        uid: string;
        name: string;
        admin: boolean;
    }[]>;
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
    me(user: any): any;
    staff(user: any): never[] | Promise<string[]>;
    logout(user: any): Promise<{
        ok: boolean;
    }>;
    heartbeat(uid: string): Promise<{
        ok: boolean;
    }>;
}
