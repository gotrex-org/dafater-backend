import { Prisma } from '@prisma/client';
import { seesTasks } from '../modules/daily-tasks/tasks-access';
import { linksWa } from '../modules/wa-groups/wa-access';

export const AUTH_USER_INCLUDE = {
  party: { select: { uid: true, id: true, name: true } },
  partner: { select: { id: true } },
} satisfies Prisma.UserInclude;

type Row = Prisma.UserGetPayload<{ include: typeof AUTH_USER_INCLUDE }>;

/** المستخدم كما يصل إلى الـ controllers (`req.user`)، من جلسة الموقع أو من تصريح Claude. */
export function toAuthUser(user: Row) {
  return {
    id: user.uid,
    intId: user.id,
    name: user.name,
    admin: user.admin,
    isPrimary: user.isPrimary,
    views: user.views,
    ledgerPartyIds: user.ledgerPartyIds ?? [],
    treasuryIds: user.treasuryIds ?? [],
    notifyTreasuryIds: user.notifyTreasuryIds ?? [],
    closeTreasuryIds: user.closeTreasuryIds ?? [],
    role: user.role,
    partyId: user.party?.uid,
    partyIntId: user.party?.id,
    partyName: user.party?.name,
    // مربوط باسم في التصفية — قسم التصفية بيظهر له (شوف SettlementViewerGuard)
    settlementLinked: !!user.partner,
    seesTasks: seesTasks(user),
    linksWa: linksWa(user),
  };
}

export type SessionUser = ReturnType<typeof toAuthUser>;
