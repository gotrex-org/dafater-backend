import { PrismaService } from '../../prisma/prisma.service';
import { SessionUser } from '../../auth/auth-user';
import { ApproveDto } from './dto/mcp.dto';
export declare class OauthService {
    private prisma;
    constructor(prisma: PrismaService);
    approve(dto: ApproveDto, userId: number): Promise<{
        redirect: string;
    }>;
    token(body: Record<string, unknown>): Promise<{
        access_token: string;
        token_type: string;
        expires_in: number;
        refresh_token: string;
        scope: string;
    }>;
    private fromCode;
    private refresh;
    userOf(accessToken: string): Promise<SessionUser | null>;
    private allowed;
    private issue;
}
