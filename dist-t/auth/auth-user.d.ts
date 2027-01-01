import { Prisma } from '@prisma/client';
export declare const AUTH_USER_INCLUDE: {
    party: {
        select: {
            uid: true;
            id: true;
            name: true;
        };
    };
    partner: {
        select: {
            id: true;
        };
    };
};
type Row = Prisma.UserGetPayload<{
    include: typeof AUTH_USER_INCLUDE;
}>;
export declare function toAuthUser(user: Row): {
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
};
export type SessionUser = ReturnType<typeof toAuthUser>;
export {};
