import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { SessionUser } from '../../../auth/auth-user';

export interface Hidden { uid(uid?: string | null): boolean; name<T extends string | null | undefined>(name: T): T | string }

/** الأطراف المخفية عن الموظف (ledgerPartyIds): لا تُفتح، ولا يظهر اسمها في فاتورة أو حركة أو كشف عربية. */
@Injectable()
export class HiddenParties {
  constructor(private prisma: PrismaService) {}

  async of(user: SessionUser): Promise<Hidden> {
    if (user.admin || !user.ledgerPartyIds.length) return hiddenFrom([]);
    // الطرف المرتبط (عميل ومورد بكشف واحد) مخفي معه، كما في كشف الحساب
    const inList = { uid: { in: user.ledgerPartyIds } };
    return hiddenFrom(await this.prisma.party.findMany({
      where: { OR: [inList, { linkedParty: inList }, { linkedFrom: inList }] }, select: { uid: true, name: true },
    }));
  }
}

export function hiddenFrom(rows: { uid: string; name: string }[]): Hidden {
  const uids = new Set(rows.map((r) => r.uid));
  const names = new Set(rows.map((r) => r.name));
  return {
    uid: (u) => !!u && uids.has(u),
    name: (n) => (n && names.has(n) ? 'طرف مخفي' : n),
  };
}
