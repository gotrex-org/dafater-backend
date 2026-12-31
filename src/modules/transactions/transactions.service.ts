import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import { EntryType, PostEntryDto, ResolveDto, UpdateTransactionDto } from './dto/transactions.dto';
import { TransactionsRepository } from './transactions.repository';
import { assertCashCurrency } from '../../common/currency-guard';
import { normalizeAr } from '../settlement/settlement-items.repository';
import { agentRates, repriceAgentRows, requireAgentRate } from '../../common/agent-rate';
import { rateAtDate } from '../../common/usd-fifo';
import { txnOwner } from '../../common/txn-owner';
import { backdateNote } from '../../common/local-day';
import { SHIP_KIND_LABEL, SHIPPING_EXPENSE_TX_TYPE } from '../../common/vehicle-profit';
import { LOADING_PAY_TYPE, loadingAccount } from '../../common/loading-account';
import { CARTONS_TOPUP_TYPE, cartonsAccount, isCartonName } from '../../common/cartons-account';

@Injectable()
export class TransactionsService {
  private readonly log = new Logger(TransactionsService.name);

  constructor(
    private repo: TransactionsRepository,
    private prisma: PrismaService,
  ) {}

  list(q: PaginationQueryDto, user: any) {
    const ownOnly = !user?.admin && user?.views?.includes('entry.ownOnly');
    return this.repo.list(q, ownOnly ? user.intId : undefined);
  }

  async recentChoices(user: any) {
    const u = await this.prisma.user.findUnique({
      where: { id: user.intId }, select: { recentCashTargets: true, recentCategoryIds: true, recentTreasuryIds: true },
    });
    return { targets: u?.recentCashTargets ?? [], categories: u?.recentCategoryIds ?? [], treasuries: u?.recentTreasuryIds ?? [] };
  }

  async agentRate(date?: string) {
    const d = date ? new Date(date) : new Date();
    if (Number.isNaN(d.getTime())) throw new BadRequestException('التاريخ غير صحيح');
    return { rate: rateAtDate(await agentRates(this.prisma), d) ?? null };
  }

  async post(dto: PostEntryDto, user?: any) {
    const tx = await this.record(dto, user);
    if (user?.intId) await this.rememberChoices(dto, user.intId);
    return tx;
  }

  /** ينقل الخزنة، والجهة والبند في صرف وتوريد النقدية، إلى أول القائمة. الحركة اتسجلت خلاص، فالفشل هنا لا يرجع خطأ للمستخدم. */
  private async rememberChoices({ type, cashTarget, categoryId, treasuryId }: PostEntryDto, userId: number) {
    try {
      if (treasuryId) await this.prisma.$executeRaw`UPDATE "User" SET "recentTreasuryIds" = array_prepend(${treasuryId}::text, array_remove("recentTreasuryIds", ${treasuryId}::text)) WHERE "id" = ${userId}`;
      if (type !== EntryType.CASH) return;
      if (cashTarget) await this.prisma.$executeRaw`UPDATE "User" SET "recentCashTargets" = array_prepend(${cashTarget}::text, array_remove("recentCashTargets", ${cashTarget}::text)) WHERE "id" = ${userId}`;
      if (categoryId) await this.prisma.$executeRaw`UPDATE "User" SET "recentCategoryIds" = array_prepend(${categoryId}::text, array_remove("recentCategoryIds", ${categoryId}::text)) WHERE "id" = ${userId}`;
    } catch (e: any) {
      this.log.warn(`recent choices not saved: ${e?.message}`);
    }
  }

  private async record(dto: PostEntryDto, user?: any) {
    const createdById = user?.intId;
    const date = new Date(dto.date);
    const amt = dto.amount;
    if (!amt || amt <= 0) throw new BadRequestException('المبلغ غير صحيح');
    this.requireTreasuryAllowed(dto.treasuryId, user);
    // السعر لا يُكتب على الحركة. نفس العملة = نفس الرقم، وحساب بالجنيه مع خزنة بالدولار في
    // التحصيل والدفع لمورد بسعر الوكيل في تاريخ الحركة.
    dto = { ...dto, rate: undefined };
    if (dto.partyId && dto.treasuryId) {
      const usesRate = dto.type === EntryType.COLLECT || dto.type === EntryType.PAY_SUPPLIER;
      const same = await this.checkPartyTreasury(dto.partyId, dto.treasuryId, usesRate);
      if (!same && usesRate) dto = { ...dto, rate: await requireAgentRate(this.prisma, date) };
    }
    // الوجهة في التحويل (treasuryId2) مش لازم تكون ضمن خزائن المستخدم — يقدر يحوّل لأي خزينة.
    // `create()` calls below mix relation `connect` syntax (treasury/party/category), which forces
    // Prisma's "checked" input — raw FK scalars like `createdById` aren't valid there, only the
    // relation form. `createMany()` is the opposite: it only accepts flat scalars, no relations.
    const eb: any = createdById ? { createdBy: { connect: { id: createdById } } } : {};

    switch (dto.type) {
      case EntryType.COLLECT: {
        this.requirePart(dto.partyId, 'العميل');
        this.requirePart(dto.treasuryId, 'الخزينة');
        const hasRate = !!(dto.rate && dto.rate > 0);
        const cashIn = hasRate ? amt / dto.rate! : amt;
        const cNote = dto.note;
        const hasFee = !!(dto.transferFee && dto.transferFee > 0);
        const collectGroupId = hasFee ? crypto.randomUUID() : undefined;
        // التحصيل + رسوم النقل رجلين لازم يتكتبوا مع بعض أو ولا واحد — createAtomic بيضمن كده.
        const collectDatas: any[] = [{
          ...eb, date, type: 'تحصيل',
          party: { connect: { uid: dto.partyId } },
          treasury: { connect: { uid: dto.treasuryId } },
          credit: amt, cashIn, note: cNote,
          ...(hasRate ? { agentPriced: true, exchangeRate: dto.rate } : {}),
          clientNote: dto.clientNote || null,
          ...(collectGroupId ? { groupId: collectGroupId } : {}),
        }];
        if (hasFee) {
          collectDatas.push({ ...eb, date, type: 'رسوم نقل', party: { connect: { uid: dto.partyId } }, debit: dto.transferFee, note: 'رسوم نقل النقدية', groupId: collectGroupId });
        }
        const [collection] = await this.repo.createAtomic(collectDatas);
        const feeNote = hasFee ? ` (شامل رسوم نقل ${dto.transferFee} ج)` : '';
        this.logTxn(user, 'CREATE', collection.uid,
          `تحصيل ${amt} ج من ${collection.party?.name ?? ''} إلى خزينة ${collection.treasury?.name ?? ''}${feeNote}`);
        return collection;
      }

      case EntryType.PAY_SUPPLIER: {
        this.requirePart(dto.partyId, 'المورد');
        this.requirePart(dto.treasuryId, 'الخزينة');
        const hasRate = !!(dto.rate && dto.rate > 0);
        const cashOut = hasRate ? amt / dto.rate! : amt;
        const note = dto.note;
        const payment = await this.repo.create({
          ...eb, date, type: 'دفعة لمورد',
          party: { connect: { uid: dto.partyId } },
          treasury: { connect: { uid: dto.treasuryId } },
          debit: amt, cashOut, note,
          ...(hasRate ? { agentPriced: true, exchangeRate: dto.rate } : {}),
        });
        this.logTxn(user, 'CREATE', payment.uid,
          `دفع ${amt} ج لـ ${payment.party?.name ?? ''} من خزينة ${payment.treasury?.name ?? ''}`);
        return payment;
      }

      case EntryType.EXPENSE: {
        this.requirePart(dto.treasuryId, 'الخزينة');
        const expenseGroupId = dto.partyId ? crypto.randomUUID() : undefined;
        // المصروف + رجله على حساب الطرف (لو موجود) يتكتبوا ذرّيًا مع بعض.
        const expenseDatas: any[] = [{
          ...eb, date, type: 'مصروف',
          category: dto.categoryId ? { connect: { uid: dto.categoryId } } : undefined,
          treasury: { connect: { uid: dto.treasuryId } },
          cashOut: amt, note: dto.note,
          // اتضاف من تاب عربية → يتثبّت عليها فيفضل في تابها مهما اتغيّر تاريخه.
          ...(dto.manifestId ? { manifest: { connect: { uid: dto.manifestId } } } : {}),
          ...(expenseGroupId ? { groupId: expenseGroupId } : {}),
        }];
        if (dto.partyId) {
          expenseDatas.push({
            ...eb, date, type: 'مصروف على عميل',
            party: { connect: { uid: dto.partyId } },
            debit: amt, note: dto.note,
            groupId: expenseGroupId,
          });
        }
        const [expTx, partyTx] = await this.repo.createAtomic(expenseDatas);
        const onParty = partyTx ? ` — على حساب ${partyTx.party?.name ?? ''}` : '';
        const catNote = expTx.category?.name ? ` (${expTx.category.name})` : '';
        this.logTxn(user, 'CREATE', expTx.uid,
          `مصروف ${amt} ج من خزينة ${expTx.treasury?.name ?? ''}${catNote}${onParty}`);
        return expTx;
      }

      case EntryType.CASH: {
        // صرف وتوريد نقدية موحّد: اتجاه (صرف/توريد) + جهة (عميل/مورد/مخزن/بضاعة/تسوية/حساب)
        const dir = dto.cashDir === 'in' ? 'in' : 'out';
        const target = dto.cashTarget || 'settlement';
        const isOut = dir === 'out';
        // تسوية العهدة لعميل/بند مالهاش خزنة (الكاش خرج وقت صرف العهدة) — زي تسوية الحساب.
        const custodyNonTreasury = target === 'custody' && dir === 'in' && (dto.custodyDest === 'client' || dto.custodyDest === 'category');
        // تسوية الحساب بتعدّل رصيد الطرف بس من غير خزينة — باقي الجهات لازمها خزينة.
        if (target !== 'account' && !custodyNonTreasury) this.requirePart(dto.treasuryId, 'الخزينة');
        const dirWord = isOut ? 'صرف' : 'توريد';
        // أثر الخزينة: صرف = خروج نقدية، توريد = دخول نقدية
        const treasuryLeg = isOut ? { cashOut: amt } : { cashIn: amt };
        // أثر الطرف (لو عميل/مورد): صرف = عليه (debit)، توريد = له (credit)
        const partyLeg = isOut ? { debit: amt } : { credit: amt };

        if (target === 'account') {
          // تسوية حساب — تعديل رصيد الطرف فقط (له/عليه) بدون تحريك الخزينة.
          this.requirePart(dto.partyId, 'الحساب');
          const tx = await this.repo.create({
            ...eb, date, type: 'تسوية',
            party: { connect: { uid: dto.partyId } },
            ...partyLeg, note: dto.note,
          });
          const dirTxt = isOut ? 'عليه' : 'له';
          this.logTxn(user, 'CREATE', tx.uid, `تسوية ${dirTxt} ${amt} ج على حساب ${tx.party?.name ?? ''}`);
          return tx;
        }

        if (target === 'custody') {
          // عهدة — فلوس مع شخص (موظف أو أي حد). صرف = يديله عهدة (عليه) + خروج من الخزينة،
          // توريد = تسوية العهدة (الشخص له). الشخص طرف بدور PERSON (يتعمل تلقائي بالاسم).
          const person = await this.resolvePerson(dto);
          const dest = dto.custodyDest || 'treasury';

          // توريد عهدة لعميل: الشخص يتقفل (له/credit) + العميل يتحمّلها (عليه/debit) — من غير خزنة.
          if (!isOut && dest === 'client') {
            this.requirePart(dto.partyId, 'العميل');
            const groupId = crypto.randomUUID();
            const [personLeg, clientLeg] = await this.repo.createAtomic([
              { ...eb, date, type: 'تسوية عهدة لعميل', party: { connect: { uid: person.uid } }, credit: amt, note: dto.note, groupId },
              { ...eb, date, type: 'تسوية عهدة لعميل', party: { connect: { uid: dto.partyId } }, debit: amt, note: dto.note, groupId },
            ]);
            this.logTxn(user, 'CREATE', personLeg.uid,
              `تسوية عهدة ${amt} ج من ${person.name} على حساب ${clientLeg.party?.name ?? ''}`);
            return personLeg;
          }

          // توريد عهدة كمصروف على بند: الشخص يتقفل (له/credit) + مصروف على البند (expAmt) — من غير خزنة.
          if (!isOut && dest === 'category') {
            this.requirePart(dto.categoryId, 'بند المصروف');
            const groupId = crypto.randomUUID();
            const [personLeg, expLeg] = await this.repo.createAtomic([
              { ...eb, date, type: 'تسوية عهدة (مصروف)', party: { connect: { uid: person.uid } }, credit: amt, note: dto.note, groupId },
              { ...eb, date, type: 'مصروف', category: { connect: { uid: dto.categoryId } }, expAmt: amt, note: dto.note, groupId },
            ]);
            this.logTxn(user, 'CREATE', personLeg.uid,
              `تسوية عهدة ${amt} ج من ${person.name} كمصروف${expLeg.category?.name ? ` (${expLeg.category.name})` : ''}`);
            return personLeg;
          }

          // الافتراضي: صرف عهدة (خروج من الخزنة) / رد عهدة كاش (دخول للخزنة).
          const tx = await this.repo.create({
            ...eb, date, type: isOut ? 'عهدة' : 'رد عهدة',
            party: { connect: { uid: person.uid } },
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, ...partyLeg, note: dto.note,
          });
          this.logTxn(user, 'CREATE', tx.uid,
            `${isOut ? 'صرف عهدة' : 'رد عهدة'} ${amt} ج ${isOut ? 'إلى' : 'من'} ${person.name} ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        if (target === 'client' || target === 'supplier') {
          this.requirePart(dto.partyId, target === 'client' ? 'العميل' : 'المورد');
          const type = `${dirWord} نقدية ${target === 'client' ? 'لعميل' : 'لمورد'}`;
          const tx = await this.repo.create({
            ...eb, date, type,
            party: { connect: { uid: dto.partyId } },
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, ...partyLeg, note: dto.note,
          });
          this.logTxn(user, 'CREATE', tx.uid,
            `${dirWord} ${amt} ج ${isOut ? 'إلى' : 'من'} ${tx.party?.name ?? ''} ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        if (target === 'loading') {
          // سداد من رصيد «العمالة» (صرف) أو استرداد منه (توريد) — حساب واحد، والتحميل نفسه
          // اتحسب مصروفاً على العربية وقت ترحيله، فالسداد مش مصروف تاني.
          const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } });
          if (tr?.currency !== 'EGP') throw new BadRequestException('العمالة بالجنيه. اختر خزنة بالجنيه');
          const acc = await loadingAccount(this.prisma);
          const tx = await this.repo.create({
            ...eb, date, type: LOADING_PAY_TYPE,
            party: { connect: { id: acc.id } },
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, ...partyLeg, note: dto.note,
          });
          this.logTxn(user, 'CREATE', tx.uid,
            `${isOut ? 'سداد' : 'استرداد'} عمالة ${amt} ج ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        // «رصيد الكراتين»، أو مصروف على بند شفتنة/كراتين: يزيد الرصيد (والتوريد ينقصه)، ومش مصروف —
        // التكلفة تتحسب لما الكراتين تطلع مع عربية من كشفها.
        const cartonCategory = (target === 'warehouse' || target === 'external') && dto.categoryId
          ? isCartonName((await this.prisma.expenseCategory.findUnique({ where: { uid: dto.categoryId }, select: { name: true } }))?.name)
          : false;
        if (target === 'cartons' || cartonCategory) {
          const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } });
          if (tr?.currency !== 'EGP') throw new BadRequestException('رصيد الكراتين بالجنيه. اختر خزنة بالجنيه');
          const acc = await cartonsAccount(this.prisma);
          const tx = await this.repo.create({
            ...eb, date, type: CARTONS_TOPUP_TYPE,
            party: { connect: { id: acc.id } },
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, ...partyLeg, note: dto.note,
          });
          this.logTxn(user, 'CREATE', tx.uid,
            `${isOut ? 'تسجيل' : 'استرداد'} رصيد كراتين ${amt} ج ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        if (target === 'shipping') {
          // مصروف شحن على عربية (تحميل/شفتنة/تطريد/مصاريف) — يدخل تكاليف العربية وربح الشحن.
          this.requirePart(dto.manifestId, 'العربية');
          if (!dto.shipKind) throw new BadRequestException('اختر نوع مصروف الشحن');
          if (dto.shipKind === 'SHIFTING') throw new BadRequestException('الشفتنة تُسجَّل من كشف العربية وتُخصم من رصيد الكراتين');
          const tx = await this.repo.create({
            ...eb, date, type: SHIPPING_EXPENSE_TX_TYPE, shipKind: dto.shipKind,
            manifest: { connect: { uid: dto.manifestId } },
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, note: dto.note,
          });
          this.logTxn(user, 'CREATE', tx.uid,
            `${dirWord} مصروف شحن (${SHIP_KIND_LABEL[dto.shipKind]}) ${amt} ج — عربية ${tx.manifest?.no ?? ''} من خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        const freight = await this.freightLink(dto, dir);
        if (target === 'external') {
          // مصروف خارجي — زي مصروف المخزن بس ببنود المجموعة الخارجية (من غير مخزن).
          this.requirePart(dto.treasuryId, 'الخزينة');
          const tx = await this.repo.create({
            ...eb, date, type: 'مصروف',
            category: dto.categoryId ? { connect: { uid: dto.categoryId } } : undefined,
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, note: dto.note || freight?.note,
            ...(dto.manifestId ? { manifest: { connect: { uid: dto.manifestId } } } : {}),
            ...freight?.data,
          });
          const catNote = tx.category?.name ? ` (${tx.category.name})` : '';
          this.logTxn(user, 'CREATE', tx.uid,
            `${dirWord} مصروف خارجي ${amt} ج${catNote} من خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        if (target === 'warehouse') {
          this.requirePart(dto.warehouseId, 'المخزن');
          const tx = await this.repo.create({
            ...eb, date, type: 'مصروف مخزن',
            warehouse: { connect: { uid: dto.warehouseId } },
            category: dto.categoryId ? { connect: { uid: dto.categoryId } } : undefined,
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, note: dto.note || freight?.note,
            // تحميل/شفتنة مربوطة بعربية — بتظهر في تكاليف الشحن في كشفها.
            ...(dto.manifestId ? { manifest: { connect: { uid: dto.manifestId } } } : {}),
            ...freight?.data,
          });
          const catNote = tx.category?.name ? ` (${tx.category.name})` : '';
          this.logTxn(user, 'CREATE', tx.uid,
            `${dirWord} مصروف مخزن ${amt} ج — ${tx.warehouse?.name ?? ''}${catNote} من خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        if (target === 'goods') {
          // التوزيع يُكتب مع الحركة في نفس الأمر، فلا توجد حركة بدون توزيع.
          // صرف يرفع صافي التكلفة، وتوريد/استرداد يقلّلها (إشارة cashOut − cashIn).
          const { shares, summary: spread } = await this.goodsCostShares(dto);
          const tx = await this.repo.create({
            ...eb, date, type: 'مصروف بضاعة',
            warehouse: dto.warehouseId ? { connect: { uid: dto.warehouseId } } : undefined,
            treasury: { connect: { uid: dto.treasuryId } },
            ...treasuryLeg, note: dto.note,
            goodsCostShares: { create: shares },
          });
          this.logTxn(user, 'CREATE', tx.uid,
            `${dirWord} مصروف بضاعة ${amt} ج${spread ? ` (${spread})` : ''} من خزينة ${tx.treasury?.name ?? ''}`);
          return tx;
        }

        // تسوية نقدية: تتخصم من إجمالي التقارير والربح
        const tx = await this.repo.create({
          ...eb, date, type: 'تسوية نقدية',
          treasury: { connect: { uid: dto.treasuryId } },
          ...treasuryLeg, note: dto.note,
        });
        this.logTxn(user, 'CREATE', tx.uid,
          `تسوية نقدية (${dirWord}) ${amt} ج من خزينة ${tx.treasury?.name ?? ''}`);
        return tx;
      }

      case EntryType.TRANSFER: {
        this.requirePart(dto.treasuryId, 'من حساب');
        this.requirePart(dto.treasuryId2, 'إلى حساب');
        // تحويل بين عملتين بسعر الوكيل في تاريخ الحركة.
        const [fromTr, toTr] = await Promise.all([
          this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { currency: true } }),
          this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId2 }, select: { currency: true } }),
        ]);
        const currencyMove = fromTr.currency !== toTr.currency;
        const fxRate = currencyMove ? await requireAgentRate(this.prisma, date) : 0;
        const received = !currencyMove ? amt : fromTr.currency === 'USD' ? amt * fxRate : amt / fxRate;
        const type = currencyMove ? 'تحويل عملة' : 'تحويل بين الخزائن';
        const transfer = await this.repo.create({
          ...eb, date, type,
          treasury: { connect: { uid: dto.treasuryId } },
          treasury2: { connect: { uid: dto.treasuryId2 } },
          cashOut: amt, cashIn2: received,
          note: dto.note,
          ...(currencyMove ? { agentPriced: true, exchangeRate: fxRate } : {}),
        });
        const recvNote = currencyMove ? ` (${received} مستلمة)` : '';
        this.logTxn(user, 'CREATE', transfer.uid,
          `${type}: ${amt} ج من خزينة ${transfer.treasury?.name ?? ''} إلى خزينة ${transfer.treasury2?.name ?? ''}${recvNote}`);
        return transfer;
      }

      case EntryType.UNKNOWN_COLLECT: {
        this.requirePart(dto.treasuryId, 'الخزينة');
        const tx = await this.repo.create({
          ...eb, date, type: 'تحصيل مجهول',
          treasury: { connect: { uid: dto.treasuryId } },
          cashIn: amt, pending: true, expAmt: dto.transferFee || 0, note: dto.note,
        });
        this.logTxn(user, 'CREATE', tx.uid, `تحصيل مجهول ${amt} ج في خزينة ${tx.treasury?.name ?? ''}`);
        return tx;
      }

      case EntryType.DEPOSIT: {
        this.requirePart(dto.treasuryId, 'الخزنة');
        const tx = await this.repo.create({
          ...eb, date, type: 'إيداع', treasury: { connect: { uid: dto.treasuryId } }, cashIn: amt, note: dto.note,
        });
        this.logTxn(user, 'CREATE', tx.uid, `إيداع ${amt} ج في خزينة ${tx.treasury?.name ?? ''}`);
        return tx;
      }

      case EntryType.WITHDRAW: {
        this.requirePart(dto.treasuryId, 'الخزنة');
        const tx = await this.repo.create({
          ...eb, date, type: 'سحب', treasury: { connect: { uid: dto.treasuryId } }, cashOut: amt, note: dto.note,
        });
        this.logTxn(user, 'CREATE', tx.uid, `سحب ${amt} ج من خزينة ${tx.treasury?.name ?? ''}`);
        return tx;
      }

      case EntryType.PARTY_TRANSFER: {
        this.requirePart(dto.partyId, 'الطرف المُحوِّل');
        this.requirePart(dto.partyId2, 'الطرف المستلم');
        if (dto.partyId === dto.partyId2) throw new BadRequestException('لا يمكن التحويل لنفس الطرف');
        const [from, to] = await Promise.all([
          this.repo.findPartyByUid(dto.partyId!),
          this.repo.findPartyByUid(dto.partyId2!),
        ]);
        if ((from.currency ?? 'EGP') !== (to.currency ?? 'EGP')) {
          throw new BadRequestException('لا يمكن التحويل بين حساب بالدولار وحساب بالجنيه');
        }
        const transferGroupId = crypto.randomUUID();
        // المُحوِّل (from) الفلوس تتسجّله (credit/له)، والمستلم (to) تتسجّل عليه (debit/عليه).
        // الرِجلين بيتعملوا ذرّيًا (createPair) عشان يستحيل يتحرّك طرف من غير التاني.
        // صيغة البيان متفق عليها كده: اللي في عمود «له» بيتكتب «تحويل من»، واللي في
        // «عليه» بيتكتب «تحويل إلى» — يبقى الطرف المذكور في السطر هو الطرف التاني.
        const [leg1] = await this.repo.createPair(
          {
            ...eb, date, type: 'تحويل بين أطراف', party: { connect: { uid: dto.partyId } },
            credit: amt, note: dto.note || `تحويل من ${to.name}`, groupId: transferGroupId,
          },
          {
            ...eb, date, type: 'تحويل بين أطراف', party: { connect: { uid: dto.partyId2 } },
            debit: amt, note: dto.note || `تحويل إلى ${from.name}`, groupId: transferGroupId,
          },
        );
        this.logTxn(user, 'CREATE', leg1.uid, `تحويل ${amt} ج من ${from.name} إلى ${to.name}`);
        return { ok: true };
      }

      case EntryType.ADJUST: {
        this.requirePart(dto.partyId, 'الحساب');
        const tx = await this.repo.create({
          ...eb, date, type: 'تسوية',
          party: { connect: { uid: dto.partyId } },
          debit: dto.direction === 'debit' ? amt : 0,
          credit: dto.direction === 'credit' ? amt : 0,
          note: dto.note,
        });
        const dir = dto.direction === 'debit' ? 'عليه' : 'له';
        this.logTxn(user, 'CREATE', tx.uid, `تسوية ${dir} ${amt} ج على حساب ${tx.party?.name ?? ''}`);
        return tx;
      }

      default:
        throw new BadRequestException('نوع حركة غير معروف');
    }
  }

  pendingList() { return this.repo.pendingList(); }

  async resolve(id: string, dto: ResolveDto, user?: any) {
    const txn = await this.repo.findByUid(id);
    if (!txn.pending) throw new BadRequestException('هذه الحركة ليست معلّقة');
    if (txn.treasury?.uid) await this.checkPartyTreasury(dto.partyId, txn.treasury.uid);
    const fee = dto.transferFee != null ? dto.transferFee : (Number(txn.expAmt) || 0);
    const resolveGroupId = fee > 0 ? crypto.randomUUID() : undefined;
    const updated = await this.repo.updatePending(id, dto.partyId, Number(txn.cashIn), resolveGroupId);
    let feeNote = '';
    if (fee > 0) {
      await this.repo.create({
        date: txn.date, type: 'رسوم نقل',
        party: { connect: { uid: dto.partyId } },
        debit: fee, note: 'رسوم نقل النقدية',
        groupId: resolveGroupId,
      });
      feeNote = ` (رسوم نقل ${fee} ج)`;
    }
    this.logTxn(user, 'UPDATE', updated.uid,
      `ترحيل تحصيل مجهول ${Number(txn.cashIn)} ج إلى العميل ${updated.party?.name ?? ''}${feeNote}`);
    return updated;
  }

  async update(id: string, dto: UpdateTransactionDto, user?: any) {
    const before = await this.repo.findByUid(id);
    // نفس فحص خزينة المستخدم اللي في post — عشان موظف مقيّد على خزنة مايعدّلش حركة على خزنة تانية.
    this.requireTreasuryAllowed(before.treasury?.uid, user);
    this.requireTreasuryAllowed(before.treasury2?.uid, user);
    if (dto.treasuryId) this.requireTreasuryAllowed(dto.treasuryId, user);

    const amountOf = (t: any) => Number(t.debit) || Number(t.credit) || Number(t.cashIn) || Number(t.cashOut) || Number(t.expAmt) || 0;
    const day = (d: Date | string) => new Date(d).toISOString().slice(0, 10);
    const amountChanged = dto.amount !== undefined && dto.amount > 0 && Math.abs(dto.amount - amountOf(before)) > 0.0001;
    const dateChanged = dto.date !== undefined && day(dto.date) !== day(before.date);
    const partyChanged = dto.partyId !== undefined && (dto.partyId || null) !== (before.party?.uid ?? null);
    const treasuryChanged = dto.treasuryId !== undefined && (dto.treasuryId || null) !== (before.treasury?.uid ?? null);
    const moneyChanged = amountChanged || dateChanged || partyChanged || treasuryChanged;

    // حركة تابعة لمستند تتعدّل من المستند نفسه، وإلا ضاع التعديل عند حفظه التالي.
    const owner = txnOwner(before);
    if (owner && moneyChanged) {
      throw new BadRequestException(`هذه الحركة مسجّلة من ${owner}. عدّلها من ${owner}، ويمكن تعديل البيان فقط من هنا`);
    }
    if (moneyChanged && (await this.prisma.loanReturn.count({ where: { txId: before.id } }))) {
      throw new BadRequestException('هذه الحركة رد سلفة. احذف الرد وسجّله من جديد من شاشة السلف');
    }

    // الخزنة الجديدة بنفس عملة القديمة، والطرف الجديد بنفس عملة القديم: المبلغ لا يتحوّل.
    if (treasuryChanged && dto.treasuryId && before.treasury) {
      const t = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } });
      if (t && t.currency !== before.treasury.currency) throw new BadRequestException('لا يمكن نقل الحركة إلى خزنة بعملة مختلفة');
    }
    if (partyChanged && dto.partyId && before.party) {
      const p = await this.prisma.party.findUnique({ where: { uid: dto.partyId }, select: { currency: true } });
      if (p && p.currency !== before.party.currency) throw new BadRequestException('لا يمكن نقل الحركة إلى حساب بعملة مختلفة');
    }

    // نقل الحركة لطرف أو خزنة بعملة مختلفة ممنوع. تعديل المبلغ أو البيان فقط مسموح.
    if (dto.partyId || dto.treasuryId) {
      const partyUid = dto.partyId || before.party?.uid;
      const treasuryUid = dto.treasuryId || before.treasury?.uid;
      if (partyUid && treasuryUid) {
        const hasRate = (Number(before.cashOut) || Number(before.cashIn) || 0) !== (Number(before.debit) || Number(before.credit) || 0);
        await this.checkPartyTreasury(partyUid, treasuryUid, hasRate);
      }
    }
    const after = await this.repo.update(id, dto);
    if (moneyChanged) await this.syncLinked(before, after, { amountChanged, dateChanged });
    const diff = this.diffTxn(before, after);
    this.logTxn(user, 'UPDATE', after.uid, `تعديل حركة: ${after.type}`, diff);
    return after;
  }

  async remove(id: string, user?: any) {
    const txn = await this.repo.findByUid(id);
    this.requireTreasuryAllowed(txn.treasury?.uid, user);
    this.requireTreasuryAllowed(txn.treasury2?.uid, user);
    const owner = txnOwner(txn);
    if (owner) throw new BadRequestException(`هذه الحركة مسجّلة من ${owner}. احذفها من ${owner}`);
    const usdOut = await this.prisma.dollarAgentTx.count({ where: { txId: txn.id, type: 'USD_OUT' } });
    const removed = await this.repo.remove(id);
    // دفعة دولار من الوكيل = سعر صرف. حذفها يغيّر سعر كل حركة مسعّرة من الوكيل.
    if (usdOut) await repriceAgentRows(this.prisma);
    return removed;
  }

  /**
   * بعد تعديل المبلغ أو التاريخ: السجلات المرتبطة بالحركة تأخذ القيمة الجديدة، حتى لا
   * يختلف الكشف عن شاشة السائق أو عن الرجل الثانية للحركة نفسها.
   */
  private async syncLinked(before: any, after: any, ch: { amountChanged: boolean; dateChanged: boolean }) {
    const amount = Number(after.debit) || Number(after.credit) || Number(after.cashIn) || Number(after.cashOut) || 0;
    const date = after.date;

    // دفعة ناولون/تأخير للسائق، وسلفة السائق: المتبقي يُحسب من الدفعة نفسها.
    const pay: any = {};
    if (ch.amountChanged) pay.amount = amount;
    if (ch.dateChanged) pay.date = date;
    if (Object.keys(pay).length) {
      await this.prisma.driverPayment.updateMany({ where: { txId: before.id }, data: pay });
      await this.prisma.driverAdvance.updateMany({ where: { txId: before.id }, data: pay });
    }
    // عطلة العربية على العميل: قيمتها في الرحلة.
    if (ch.amountChanged && before.type === 'truckDelay') {
      await this.prisma.driverTrip.updateMany({ where: { delayTxId: before.id }, data: { delayFee: Number(after.debit) || amount } });
    }

    // رجل ثانية من نفس العملية (مصروف + مصروف على عميل، تسوية عهدة كمصروف، تحصيل + رسوم نقل).
    // التاريخ يتنقل للكل. المبلغ يتنقل للرجل التي تحمل نفس المبلغ فقط، لا لرسوم النقل.
    if (before.groupId) {
      const legs = await this.prisma.transaction.findMany({
        where: { groupId: before.groupId, id: { not: before.id } },
        select: { id: true, type: true, debit: true, credit: true, cashIn: true, cashOut: true, expAmt: true },
      });
      const oldAmount = Number(before.debit) || Number(before.credit) || Number(before.cashIn) || Number(before.cashOut) || Number(before.expAmt) || 0;
      for (const l of legs) {
        const data: any = {};
        if (ch.dateChanged) data.date = date;
        if (ch.amountChanged && l.type !== 'رسوم نقل') {
          for (const f of ['debit', 'credit', 'cashIn', 'cashOut', 'expAmt'] as const) {
            if (Math.abs((Number(l[f]) || 0) - oldAmount) < 0.0001 && oldAmount > 0) data[f] = amount;
          }
        }
        if (Object.keys(data).length) await this.prisma.transaction.update({ where: { id: l.id }, data });
      }
    }

    // الحركة المسعّرة من الوكيل تأخذ سعر تاريخها الجديد، ودفعة الدولار نفسها سعر صرف.
    const usdOut = await this.prisma.dollarAgentTx.count({ where: { txId: before.id, type: 'USD_OUT' } });
    if ((before.agentPriced && ch.dateChanged) || usdOut) await repriceAgentRows(this.prisma);
  }

  // صرف نقدية على بضاعة — نصيب كل (فاتورة شراء، صنف) من المبلغ في GoodsCostShare، ويدخل
  // تكلفة الصنف في balances.purchaseCosts. كان يُضاف على ناولون البند، فتعديل الفاتورة
  // بعدها كان يُخرج المبلغ من الخزنة مرة ثانية كناولون داخلي.
  // بدون أصناف = سطر واحد غير موزّع (invoiceId فارغ) يُحسب مصروفاً في الأرباح والخسائر.
  private async goodsCostShares(dto: PostEntryDto) {
    const mode = dto.goodsMode;
    const targets: { invoiceId: number; productId: number; weight: number }[] = [];
    let summary = '';

    if (mode === 'invoices' && dto.invoiceIds?.length) {
      const items = await this.prisma.invoiceItem.findMany({
        where: { invoice: { uid: { in: dto.invoiceIds }, kind: 'PURCHASE', fake: false, pending: false }, product: { service: false } },
        select: { qty: true, invoiceId: true, productId: true },
      });
      for (const it of items) targets.push({ invoiceId: it.invoiceId, productId: it.productId, weight: it.qty > 0 ? it.qty : 1 });
      summary = `موزّع على ${dto.invoiceIds.length} فاتورة`;
    } else if ((mode === 'products' || mode === 'count') && dto.goodsItems?.length) {
      for (const gi of dto.goodsItems) {
        if (!gi?.productId) continue;
        // آخر فاتورة شراء للصنف.
        const item = await this.prisma.invoiceItem.findFirst({
          where: { product: { uid: gi.productId }, invoice: { kind: 'PURCHASE', fake: false, pending: false } },
          orderBy: [{ invoice: { date: 'desc' } }, { id: 'desc' }],
          select: { invoiceId: true, productId: true },
        });
        if (item) targets.push({ ...item, weight: mode === 'count' ? (gi.count && gi.count > 0 ? gi.count : 1) : 1 });
      }
      summary = `موزّع على ${targets.length} صنف`;
    }

    const totalWeight = targets.reduce((s, t) => s + t.weight, 0);
    if (totalWeight <= 0) return { shares: [{ fraction: 1 }], summary: 'بدون توزيع على أصناف' };
    const shares = targets.map((t) => ({
      invoice: { connect: { id: t.invoiceId } },
      product: { connect: { id: t.productId } },
      fraction: t.weight / totalWeight,
    }));
    return { shares, summary };
  }

  // يرجّع true لو الطرف والخزنة بنفس العملة.
  async checkPartyTreasury(partyUid: string, treasuryUid: string, hasRate = false) {
    const [party, treasury] = await Promise.all([
      this.prisma.party.findUnique({ where: { uid: partyUid }, select: { currency: true } }),
      this.prisma.treasuryAccount.findUnique({ where: { uid: treasuryUid }, select: { currency: true } }),
    ]);
    if (!party || !treasury) return false;
    assertCashCurrency(party.currency, treasury.currency, hasRate);
    return party.currency === treasury.currency;
  }

  // فواتير الشراء التي فيها صنف بهذا الاسم، الأحدث أولاً.
  async freightLines(search?: string) {
    const words = normalizeAr(search ?? '').split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const products = await this.prisma.product.findMany({ where: { service: false }, select: { id: true, name: true } });
    const ids = products.filter((p) => { const n = normalizeAr(p.name); return words.every((w) => n.includes(w)); }).map((p) => p.id);
    if (!ids.length) return [];
    const items = await this.prisma.invoiceItem.findMany({
      where: { productId: { in: ids }, invoice: { kind: 'PURCHASE', fake: false, pending: false } },
      select: {
        qty: true,
        product: { select: { uid: true, name: true, unit: true } },
        invoice: { select: { uid: true, no: true, date: true, party: { select: { name: true } } } },
      },
      orderBy: [{ invoice: { date: 'desc' } }, { id: 'desc' }],
      take: 200,
    });
    // صنف مكرر في نفس الفاتورة يظهر مرة واحدة بإجمالي كميته.
    const rows = new Map<string, { invoiceId: string; invoiceNo: string; date: Date; supplierName: string; productId: string; productName: string; unit: string | null; qty: number }>();
    for (const it of items) {
      const key = `${it.invoice.uid}:${it.product.uid}`;
      const row = rows.get(key);
      if (row) { row.qty += it.qty; continue; }
      rows.set(key, {
        invoiceId: it.invoice.uid, invoiceNo: it.invoice.no, date: it.invoice.date, supplierName: it.invoice.party?.name ?? '',
        productId: it.product.uid, productName: it.product.name, unit: it.product.unit ?? null, qty: it.qty,
      });
    }
    return [...rows.values()].slice(0, 50);
  }

  // تحميل الناولون على (فاتورة شراء، صنف). المبلغ بالجنيه ويدخل تكلفة الصنف.
  private async freightLink(dto: PostEntryDto, dir: 'in' | 'out') {
    if (!dto.freightInvoiceId && !dto.freightProductId) return null;
    if (dir !== 'out' || (dto.cashTarget !== 'external' && dto.cashTarget !== 'warehouse')) {
      throw new BadRequestException('تحميل الناولون على صنف متاح في صرف المصاريف فقط');
    }
    if (!dto.freightInvoiceId || !dto.freightProductId) throw new BadRequestException('اختر الصنف وفاتورة الشراء');
    const item = await this.prisma.invoiceItem.findFirst({
      where: { product: { uid: dto.freightProductId }, invoice: { uid: dto.freightInvoiceId, kind: 'PURCHASE', fake: false, pending: false } },
      select: { productId: true, invoiceId: true, product: { select: { name: true } }, invoice: { select: { no: true } } },
    });
    if (!item) throw new BadRequestException('الصنف غير موجود في فاتورة الشراء المحددة');
    const treasury = dto.treasuryId
      ? await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } })
      : null;
    if (treasury?.currency === 'USD') throw new BadRequestException('تحميل الناولون على صنف يتم من خزنة بالجنيه');
    return {
      note: `ناولون داخلي على ${item.product.name} — فاتورة شراء #${item.invoice.no}`,
      data: { freightInvoice: { connect: { id: item.invoiceId } }, freightProduct: { connect: { id: item.productId } } },
    };
  }

  private requirePart(value: string | undefined, label: string) {
    if (!value) throw new BadRequestException(`اختر ${label}`);
  }

  // صاحب العهدة — طرف بدور PERSON. الاسم (holderName) هو المصدر الأساسي، عشان في تسوية
  // العهدة لعميل يبقى partyId هو العميل (مش صاحب العهدة). لو مفيش اسم نرجع لـ partyId.
  private async resolvePerson(dto: PostEntryDto): Promise<{ uid: string; name: string }> {
    const name = (dto.holderName || '').trim();
    if (name) {
      const existing = await this.prisma.party.findFirst({ where: { name, role: 'PERSON' }, select: { uid: true, name: true } });
      if (existing) return existing;
      return this.prisma.party.create({ data: { name, role: 'PERSON' }, select: { uid: true, name: true } });
    }
    if (dto.partyId) {
      const p = await this.prisma.party.findUnique({ where: { uid: dto.partyId }, select: { uid: true, name: true } });
      if (p) return p;
    }
    throw new BadRequestException('اكتب اسم صاحب العهدة');
  }

  private requireTreasuryAllowed(treasuryUid: string | undefined, user?: any) {
    if (!treasuryUid || !user || user.admin) return;
    const allowed: string[] = user.treasuryIds ?? [];
    if (allowed.length && !allowed.includes(treasuryUid)) {
      throw new ForbiddenException('غير مصرح لك بالتعامل مع هذه الخزينة');
    }
  }

  // Money movements are compound/multi-leg and need real party/treasury names in
  // the message, which the generic URL-based AuditInterceptor can't build from a
  // flat response body — so transactions log themselves directly. See
  // AuditInterceptor's early-return for entity === 'transactions' (CREATE/UPDATE).
  private logTxn(
    user: any,
    action: 'CREATE' | 'UPDATE',
    entityUid: string | null,
    summary: string | null,
    diff?: Record<string, { from: any; to: any }>,
  ) {
    if (!user?.name) return;
    void (async () => {
      // تاريخ الحركة لو مختلف عن يوم التسجيل — «توريد … بتاريخ 2026-12-01».
      const txn = entityUid
        ? await this.prisma.transaction.findUnique({ where: { uid: entityUid }, select: { date: true } }).catch(() => null)
        : null;
      const note = backdateNote(txn?.date);
      await this.prisma.auditLog.create({
        data: {
          userName: user.name,
          action,
          entity: 'transactions',
          entityUid,
          // via: حركة جهّزها Claude وأكدها المستخدم من دفاتر
          summary: summary != null ? summary + note + (user.via ? ` — ${user.via}` : '') : note ? note.slice(3) : null,
          ...(diff && Object.keys(diff).length ? { diff } : {}),
          ...(action === 'UPDATE' && !user.admin ? { reviewStatus: 'PENDING' } : {}),
        },
      });
    })().catch(() => undefined);
  }

  private diffTxn(before: any, after: any): Record<string, { from: any; to: any }> {
    const changes: Record<string, { from: any; to: any }> = {};

    const amtOf = (t: any) => t.debit || t.credit || t.cashIn || t.cashOut || 0;
    const beforeAmt = amtOf(before);
    const afterAmt = amtOf(after);
    if (beforeAmt !== afterAmt) changes['المبلغ'] = { from: beforeAmt, to: afterAmt };

    const dateOf = (t: any) => new Date(t.date).toISOString().slice(0, 10);
    if (dateOf(before) !== dateOf(after)) changes['التاريخ'] = { from: dateOf(before), to: dateOf(after) };

    const beforeNote = before.note ?? null;
    const afterNote = after.note ?? null;
    if (beforeNote !== afterNote) changes['ملاحظة'] = { from: beforeNote, to: afterNote };

    const beforeParty = before.party?.name ?? null;
    const afterParty = after.party?.name ?? null;
    if (beforeParty !== afterParty) changes['الطرف'] = { from: beforeParty, to: afterParty };

    const beforeTreasury = before.treasury?.name ?? null;
    const afterTreasury = after.treasury?.name ?? null;
    if (beforeTreasury !== afterTreasury) changes['الخزينة'] = { from: beforeTreasury, to: afterTreasury };

    return changes;
  }
}
