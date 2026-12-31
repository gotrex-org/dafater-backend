import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PendingEntry, Prisma } from '@prisma/client';
import type { SessionUser } from '../../../auth/auth-user';
import { agentRates, requireAgentRate } from '../../../common/agent-rate';
import { isCartonName } from '../../../common/cartons-account';
import { rateAtDate } from '../../../common/usd-fifo';
import { PrismaService } from '../../../prisma/prisma.service';
import { EntryType, PostEntryDto } from '../../transactions/dto/transactions.dto';
import { TransactionsService } from '../../transactions/transactions.service';
import { ENTRY_MS, webUrl } from '../mcp.config';
import { HiddenParties } from '../tools/hidden-parties';
import { entryHash, mayPost, roleFor, stateOf } from './entry-rules';

const ROLE_ERROR = { CLIENT: 'الحساب المختار ليس عميلاً', SUPPLIER: 'الحساب المختار ليس مورداً', PERSON: 'الحساب المختار ليس صاحب عهدة' };
const TARGET_AR: Record<string, string> = {
  client: 'عميل', supplier: 'مورد', warehouse: 'مخزن', external: 'مصروف خارجي', settlement: 'تسوية نقدية', custody: 'عهدة',
};
const round = (n: number) => Math.round(n * 100) / 100;

@Injectable()
export class EntriesService {
  private readonly log = new Logger(EntriesService.name);

  constructor(
    private prisma: PrismaService,
    private transactions: TransactionsService,
    private hidden: HiddenParties,
  ) {}

  /** يحفظ الحركة بانتظار التأكيد. لا يكتب أي حركة مالية. */
  async prepare(dto: PostEntryDto, user: SessionUser) {
    await this.check(dto, user);
    const hash = entryHash(dto);
    const now = new Date();
    const same = await this.prisma.pendingEntry.findFirst({ where: { userId: user.intId, hash, status: 'PENDING', expiresAt: { gt: now } } });
    const entry = same ?? await this.prisma.pendingEntry.create({
      data: { userId: user.intId, payload: dto as unknown as Prisma.InputJsonValue, hash, expiresAt: new Date(now.getTime() + ENTRY_MS) },
    });
    return {
      status: 'لم تُسجَّل بعد. تُسجَّل فقط عندما يفتح المستخدم الرابط ويضغط «تم» داخل دفاتر',
      entryId: entry.uid,
      confirmUrl: `${webUrl()}/confirm/${entry.uid}`,
      ...(same ? { note: 'هذه الحركة مجهّزة من قبل ولم تُؤكد. هذا رابطها نفسه' } : {}),
      summary: await this.describe(dto),
    };
  }

  async view(uid: string, user: SessionUser) {
    const e = await this.own(uid, user);
    return { id: e.uid, state: stateOf(e), expiresAt: e.expiresAt, createdAt: e.createdAt, ...(await this.describe(e.payload as unknown as PostEntryDto)) };
  }

  async cancel(uid: string, user: SessionUser) {
    await this.own(uid, user);
    const r = await this.prisma.pendingEntry.updateMany({ where: { uid, status: 'PENDING' }, data: { status: 'CANCELLED' } });
    if (!r.count) throw await this.closed(uid);
    return { state: 'cancelled' as const };
  }

  /** «تم» من شاشة دفاتر: المكان الوحيد الذي تتحول فيه الحركة المجهّزة إلى حركة فعلية. */
  async confirm(uid: string, user: SessionUser) {
    const entry = await this.own(uid, user);
    const dto = entry.payload as unknown as PostEntryDto;
    if (stateOf(entry) !== 'pending') throw await this.closed(uid);
    await this.check(dto, user); // الصلاحيات أو الحسابات قد تتغير بعد التجهيز

    // الحجز: من ضغطتين في نفس اللحظة، واحدة فقط تغيّر الحالة
    const claimed = await this.prisma.pendingEntry.updateMany({
      where: { uid, status: 'PENDING', expiresAt: { gt: new Date() } }, data: { status: 'POSTING' },
    });
    if (!claimed.count) throw await this.closed(uid);

    let tx: { uid?: string };
    try {
      tx = await this.transactions.post(dto, { ...user, via: 'من Claude' }) as any;
    } catch (e) {
      // رفض واضح قبل الكتابة: يرجع الطلب كما كان. غير ذلك النتيجة غير معروفة، فلا يُعاد تلقائياً
      if (e instanceof HttpException || e instanceof Prisma.PrismaClientKnownRequestError) {
        await this.prisma.pendingEntry.update({ where: { uid }, data: { status: 'PENDING' } });
        throw e;
      }
      this.log.error(`entry ${uid}: outcome unknown: ${(e as Error)?.message}`);
      throw await this.closed(uid);
    }
    await this.prisma.pendingEntry.update({ where: { uid }, data: { status: 'POSTED', txUid: tx?.uid ?? null } });
    return { state: 'posted' as const };
  }

  private async own(uid: string, user: SessionUser): Promise<PendingEntry> {
    const e = await this.prisma.pendingEntry.findUnique({ where: { uid } });
    // نفس الرد لطلب غيره ولطلب غير موجود
    if (!e || e.userId !== user.intId) throw new NotFoundException('الحركة غير موجودة، أو جهّزها مستخدم آخر');
    return e;
  }

  private async closed(uid: string) {
    const e = await this.prisma.pendingEntry.findUniqueOrThrow({ where: { uid } });
    return new ConflictException({
      posted: 'هذه الحركة مسجلة بالفعل',
      cancelled: 'هذه الحركة ملغاة',
      expired: 'انتهت مهلة تأكيد هذه الحركة. اطلب من Claude تجهيزها مرة أخرى',
      posting: 'التسجيل لم يكتمل أو نتيجته غير معروفة. راجع حركة الخزنة قبل إعادة التسجيل',
      pending: 'لم تُسجَّل الحركة. حاول مرة أخرى',
    }[stateOf(e)]);
  }

  private async check(dto: PostEntryDto, user: SessionUser) {
    if (!mayPost(dto.type, user)) throw new ForbiddenException('ليس لديك صلاحية تسجيل هذا النوع من الحركات');
    if (!(dto.amount > 0)) throw new BadRequestException('المبلغ غير صحيح');

    const { party, treasury, treasury2, warehouse, category } = await this.refs(dto);
    if (!treasury) throw new BadRequestException('الخزنة غير موجودة');
    if (!user.admin && user.treasuryIds.length && !user.treasuryIds.includes(treasury.uid)) {
      throw new ForbiddenException('غير مصرح لك بالتعامل مع هذه الخزنة');
    }

    const role = roleFor(dto);
    if (role) {
      if (!party || party.hidden || (await this.hidden.of(user)).uid(party.uid)) throw new BadRequestException('الحساب غير موجود');
      if (party.role !== role) throw new BadRequestException(ROLE_ERROR[role]);
      const priced = dto.type === EntryType.COLLECT || dto.type === EntryType.PAY_SUPPLIER;
      const same = await this.transactions.checkPartyTreasury(party.uid, treasury.uid, priced);
      if (!same) await requireAgentRate(this.prisma, new Date(dto.date));
    }

    if (dto.type === EntryType.TRANSFER) {
      if (!treasury2) throw new BadRequestException('الخزنة المستلمة غير موجودة');
      if (treasury2.uid === treasury.uid) throw new BadRequestException('لا يمكن التحويل إلى نفس الخزنة');
      if (treasury2.currency !== treasury.currency) await requireAgentRate(this.prisma, new Date(dto.date));
    }
    if (dto.cashTarget === 'warehouse' && !warehouse) throw new BadRequestException('اختر المخزن');
    if (dto.cashTarget === 'external' && !category) throw new BadRequestException('اختر بند المصروف الخارجي');
    if (dto.categoryId) {
      if (!category || category.hidden) throw new BadRequestException('بند المصروف غير موجود');
      if (isCartonName(category.name)) throw new BadRequestException('الكراتين والشفتنة تُسجَّل من شاشتها في دفاتر');
      if (category.group !== (dto.cashTarget === 'external' ? 'EXTERNAL' : 'WAREHOUSE')) {
        throw new BadRequestException('بند المصروف لا يخص هذه الجهة');
      }
    }
  }

  private async refs(dto: PostEntryDto) {
    const by = (uid?: string) => ({ where: { uid: uid! } });
    const [party, treasury, treasury2, warehouse, category] = await Promise.all([
      dto.partyId ? this.prisma.party.findUnique(by(dto.partyId)) : null,
      dto.treasuryId ? this.prisma.treasuryAccount.findUnique(by(dto.treasuryId)) : null,
      dto.treasuryId2 ? this.prisma.treasuryAccount.findUnique(by(dto.treasuryId2)) : null,
      dto.warehouseId ? this.prisma.warehouse.findUnique(by(dto.warehouseId)) : null,
      dto.categoryId ? this.prisma.expenseCategory.findUnique(by(dto.categoryId)) : null,
    ]);
    return { party, treasury, treasury2, warehouse, category };
  }

  /** الملخص المعروض: الأسماء من قاعدة البيانات الآن، وليست نصاً كتبه Claude. */
  private async describe(dto: PostEntryDto) {
    const { party, treasury, treasury2, warehouse, category } = await this.refs(dto);
    const out = dto.type === EntryType.PAY_SUPPLIER || (dto.type === EntryType.CASH && dto.cashDir !== 'in');
    const title = {
      [EntryType.COLLECT]: 'تحصيل من عميل',
      [EntryType.PAY_SUPPLIER]: 'دفع لمورد',
      [EntryType.CASH]: out ? 'صرف نقدية' : 'توريد نقدية',
      [EntryType.TRANSFER]: 'تحويل بين الخزن',
    }[dto.type as string] ?? 'حركة';
    // المبلغ بعملة الحساب إن وُجد، وإلا بعملة الخزنة — نفس تفسير TransactionsService
    const currency = party?.currency ?? treasury?.currency ?? 'EGP';
    const other = dto.type === EntryType.TRANSFER ? treasury2?.currency : treasury?.currency;
    let exchange: { rate: number; amount: number; currency: string } | null = null;
    if (other && other !== currency) {
      const rate = rateAtDate(await agentRates(this.prisma), new Date(dto.date));
      if (rate) exchange = { rate, amount: round(other === 'USD' ? dto.amount / rate : dto.amount * rate), currency: other };
    }
    return {
      title, direction: dto.type === EntryType.TRANSFER ? 'move' : out ? 'out' : 'in',
      amount: dto.amount, currency, exchange, date: dto.date.slice(0, 10),
      target: dto.cashTarget ? TARGET_AR[dto.cashTarget] : null,
      account: party?.name ?? null, treasury: treasury?.name ?? null, toTreasury: treasury2?.name ?? null,
      warehouse: warehouse?.name ?? null, category: category?.name ?? null, note: dto.note ?? null,
    };
  }
}
