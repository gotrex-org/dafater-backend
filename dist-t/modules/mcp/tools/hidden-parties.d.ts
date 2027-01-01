import { PrismaService } from '../../../prisma/prisma.service';
import type { SessionUser } from '../../../auth/auth-user';
export interface Hidden {
    uid(uid?: string | null): boolean;
    name<T extends string | null | undefined>(name: T): T | string;
}
export declare class HiddenParties {
    private prisma;
    constructor(prisma: PrismaService);
    of(user: SessionUser): Promise<Hidden>;
}
export declare function hiddenFrom(rows: {
    uid: string;
    name: string;
}[]): Hidden;
