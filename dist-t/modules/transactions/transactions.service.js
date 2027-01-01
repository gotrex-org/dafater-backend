"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var TransactionsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.TransactionsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const transactions_dto_1 = require("./dto/transactions.dto");
const transactions_repository_1 = require("./transactions.repository");
const currency_guard_1 = require("../../common/currency-guard");
const settlement_items_repository_1 = require("../settlement/settlement-items.repository");
const agent_rate_1 = require("../../common/agent-rate");
const usd_fifo_1 = require("../../common/usd-fifo");
const txn_owner_1 = require("../../common/txn-owner");
const local_day_1 = require("../../common/local-day");
const vehicle_profit_1 = require("../../common/vehicle-profit");
const loading_account_1 = require("../../common/loading-account");
const cartons_account_1 = require("../../common/cartons-account");
let TransactionsService = TransactionsService_1 = class TransactionsService {
    constructor(repo, prisma) {
        this.repo = repo;
        this.prisma = prisma;
        this.log = new common_1.Logger(TransactionsService_1.name);
    }
    list(q, user) {
        const ownOnly = !user?.admin && user?.views?.includes('entry.ownOnly');
        return this.repo.list(q, ownOnly ? user.intId : undefined);
    }
    async recentChoices(user) {
        const u = await this.prisma.user.findUnique({
            where: { id: user.intId }, select: { recentCashTargets: true, recentCategoryIds: true, recentTreasuryIds: true },
        });
        return { targets: u?.recentCashTargets ?? [], categories: u?.recentCategoryIds ?? [], treasuries: u?.recentTreasuryIds ?? [] };
    }
    async agentRate(date) {
        const d = date ? new Date(date) : new Date();
        if (Number.isNaN(d.getTime()))
            throw new common_1.BadRequestException('التاريخ غير صحيح');
        return { rate: (0, usd_fifo_1.rateAtDate)(await (0, agent_rate_1.agentRates)(this.prisma), d) ?? null };
    }
    async post(dto, user) {
        const tx = await this.record(dto, user);
        if (user?.intId)
            await this.rememberChoices(dto, user.intId);
        return tx;
    }
    async rememberChoices({ type, cashTarget, categoryId, treasuryId }, userId) {
        try {
            if (treasuryId)
                await this.prisma.$executeRaw `UPDATE "User" SET "recentTreasuryIds" = array_prepend(${treasuryId}::text, array_remove("recentTreasuryIds", ${treasuryId}::text)) WHERE "id" = ${userId}`;
            if (type !== transactions_dto_1.EntryType.CASH)
                return;
            if (cashTarget)
                await this.prisma.$executeRaw `UPDATE "User" SET "recentCashTargets" = array_prepend(${cashTarget}::text, array_remove("recentCashTargets", ${cashTarget}::text)) WHERE "id" = ${userId}`;
            if (categoryId)
                await this.prisma.$executeRaw `UPDATE "User" SET "recentCategoryIds" = array_prepend(${categoryId}::text, array_remove("recentCategoryIds", ${categoryId}::text)) WHERE "id" = ${userId}`;
        }
        catch (e) {
            this.log.warn(`recent choices not saved: ${e?.message}`);
        }
    }
    async record(dto, user) {
        const createdById = user?.intId;
        const date = new Date(dto.date);
        const amt = dto.amount;
        if (!amt || amt <= 0)
            throw new common_1.BadRequestException('المبلغ غير صحيح');
        this.requireTreasuryAllowed(dto.treasuryId, user);
        dto = { ...dto, rate: undefined };
        if (dto.partyId && dto.treasuryId) {
            const usesRate = dto.type === transactions_dto_1.EntryType.COLLECT || dto.type === transactions_dto_1.EntryType.PAY_SUPPLIER;
            const same = await this.checkPartyTreasury(dto.partyId, dto.treasuryId, usesRate);
            if (!same && usesRate)
                dto = { ...dto, rate: await (0, agent_rate_1.requireAgentRate)(this.prisma, date) };
        }
        const eb = createdById ? { createdBy: { connect: { id: createdById } } } : {};
        switch (dto.type) {
            case transactions_dto_1.EntryType.COLLECT: {
                this.requirePart(dto.partyId, 'العميل');
                this.requirePart(dto.treasuryId, 'الخزينة');
                const hasRate = !!(dto.rate && dto.rate > 0);
                const cashIn = hasRate ? amt / dto.rate : amt;
                const cNote = dto.note;
                const hasFee = !!(dto.transferFee && dto.transferFee > 0);
                const collectGroupId = hasFee ? crypto.randomUUID() : undefined;
                const collectDatas = [{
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
                this.logTxn(user, 'CREATE', collection.uid, `تحصيل ${amt} ج من ${collection.party?.name ?? ''} إلى خزينة ${collection.treasury?.name ?? ''}${feeNote}`);
                return collection;
            }
            case transactions_dto_1.EntryType.PAY_SUPPLIER: {
                this.requirePart(dto.partyId, 'المورد');
                this.requirePart(dto.treasuryId, 'الخزينة');
                const hasRate = !!(dto.rate && dto.rate > 0);
                const cashOut = hasRate ? amt / dto.rate : amt;
                const note = dto.note;
                const payment = await this.repo.create({
                    ...eb, date, type: 'دفعة لمورد',
                    party: { connect: { uid: dto.partyId } },
                    treasury: { connect: { uid: dto.treasuryId } },
                    debit: amt, cashOut, note,
                    ...(hasRate ? { agentPriced: true, exchangeRate: dto.rate } : {}),
                });
                this.logTxn(user, 'CREATE', payment.uid, `دفع ${amt} ج لـ ${payment.party?.name ?? ''} من خزينة ${payment.treasury?.name ?? ''}`);
                return payment;
            }
            case transactions_dto_1.EntryType.EXPENSE: {
                this.requirePart(dto.treasuryId, 'الخزينة');
                const expenseGroupId = dto.partyId ? crypto.randomUUID() : undefined;
                const expenseDatas = [{
                        ...eb, date, type: 'مصروف',
                        category: dto.categoryId ? { connect: { uid: dto.categoryId } } : undefined,
                        treasury: { connect: { uid: dto.treasuryId } },
                        cashOut: amt, note: dto.note,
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
                this.logTxn(user, 'CREATE', expTx.uid, `مصروف ${amt} ج من خزينة ${expTx.treasury?.name ?? ''}${catNote}${onParty}`);
                return expTx;
            }
            case transactions_dto_1.EntryType.CASH: {
                const dir = dto.cashDir === 'in' ? 'in' : 'out';
                const target = dto.cashTarget || 'settlement';
                const isOut = dir === 'out';
                const custodyNonTreasury = target === 'custody' && dir === 'in' && (dto.custodyDest === 'client' || dto.custodyDest === 'category');
                if (target !== 'account' && !custodyNonTreasury)
                    this.requirePart(dto.treasuryId, 'الخزينة');
                const dirWord = isOut ? 'صرف' : 'توريد';
                const treasuryLeg = isOut ? { cashOut: amt } : { cashIn: amt };
                const partyLeg = isOut ? { debit: amt } : { credit: amt };
                if (target === 'account') {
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
                    const person = await this.resolvePerson(dto);
                    const dest = dto.custodyDest || 'treasury';
                    if (!isOut && dest === 'client') {
                        this.requirePart(dto.partyId, 'العميل');
                        const groupId = crypto.randomUUID();
                        const [personLeg, clientLeg] = await this.repo.createAtomic([
                            { ...eb, date, type: 'تسوية عهدة لعميل', party: { connect: { uid: person.uid } }, credit: amt, note: dto.note, groupId },
                            { ...eb, date, type: 'تسوية عهدة لعميل', party: { connect: { uid: dto.partyId } }, debit: amt, note: dto.note, groupId },
                        ]);
                        this.logTxn(user, 'CREATE', personLeg.uid, `تسوية عهدة ${amt} ج من ${person.name} على حساب ${clientLeg.party?.name ?? ''}`);
                        return personLeg;
                    }
                    if (!isOut && dest === 'category') {
                        this.requirePart(dto.categoryId, 'بند المصروف');
                        const groupId = crypto.randomUUID();
                        const [personLeg, expLeg] = await this.repo.createAtomic([
                            { ...eb, date, type: 'تسوية عهدة (مصروف)', party: { connect: { uid: person.uid } }, credit: amt, note: dto.note, groupId },
                            { ...eb, date, type: 'مصروف', category: { connect: { uid: dto.categoryId } }, expAmt: amt, note: dto.note, groupId },
                        ]);
                        this.logTxn(user, 'CREATE', personLeg.uid, `تسوية عهدة ${amt} ج من ${person.name} كمصروف${expLeg.category?.name ? ` (${expLeg.category.name})` : ''}`);
                        return personLeg;
                    }
                    const tx = await this.repo.create({
                        ...eb, date, type: isOut ? 'عهدة' : 'رد عهدة',
                        party: { connect: { uid: person.uid } },
                        treasury: { connect: { uid: dto.treasuryId } },
                        ...treasuryLeg, ...partyLeg, note: dto.note,
                    });
                    this.logTxn(user, 'CREATE', tx.uid, `${isOut ? 'صرف عهدة' : 'رد عهدة'} ${amt} ج ${isOut ? 'إلى' : 'من'} ${person.name} ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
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
                    this.logTxn(user, 'CREATE', tx.uid, `${dirWord} ${amt} ج ${isOut ? 'إلى' : 'من'} ${tx.party?.name ?? ''} ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
                    return tx;
                }
                if (target === 'loading') {
                    const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } });
                    if (tr?.currency !== 'EGP')
                        throw new common_1.BadRequestException('العمالة بالجنيه. اختر خزنة بالجنيه');
                    const acc = await (0, loading_account_1.loadingAccount)(this.prisma);
                    const tx = await this.repo.create({
                        ...eb, date, type: loading_account_1.LOADING_PAY_TYPE,
                        party: { connect: { id: acc.id } },
                        treasury: { connect: { uid: dto.treasuryId } },
                        ...treasuryLeg, ...partyLeg, note: dto.note,
                    });
                    this.logTxn(user, 'CREATE', tx.uid, `${isOut ? 'سداد' : 'استرداد'} عمالة ${amt} ج ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
                    return tx;
                }
                const cartonCategory = (target === 'warehouse' || target === 'external') && dto.categoryId
                    ? (0, cartons_account_1.isCartonName)((await this.prisma.expenseCategory.findUnique({ where: { uid: dto.categoryId }, select: { name: true } }))?.name)
                    : false;
                if (target === 'cartons' || cartonCategory) {
                    const tr = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } });
                    if (tr?.currency !== 'EGP')
                        throw new common_1.BadRequestException('رصيد الكراتين بالجنيه. اختر خزنة بالجنيه');
                    const acc = await (0, cartons_account_1.cartonsAccount)(this.prisma);
                    const tx = await this.repo.create({
                        ...eb, date, type: cartons_account_1.CARTONS_TOPUP_TYPE,
                        party: { connect: { id: acc.id } },
                        treasury: { connect: { uid: dto.treasuryId } },
                        ...treasuryLeg, ...partyLeg, note: dto.note,
                    });
                    this.logTxn(user, 'CREATE', tx.uid, `${isOut ? 'تسجيل' : 'استرداد'} رصيد كراتين ${amt} ج ${isOut ? 'من' : 'إلى'} خزينة ${tx.treasury?.name ?? ''}`);
                    return tx;
                }
                if (target === 'shipping') {
                    this.requirePart(dto.manifestId, 'العربية');
                    if (!dto.shipKind)
                        throw new common_1.BadRequestException('اختر نوع مصروف الشحن');
                    if (dto.shipKind === 'SHIFTING')
                        throw new common_1.BadRequestException('الشفتنة تُسجَّل من كشف العربية وتُخصم من رصيد الكراتين');
                    const tx = await this.repo.create({
                        ...eb, date, type: vehicle_profit_1.SHIPPING_EXPENSE_TX_TYPE, shipKind: dto.shipKind,
                        manifest: { connect: { uid: dto.manifestId } },
                        treasury: { connect: { uid: dto.treasuryId } },
                        ...treasuryLeg, note: dto.note,
                    });
                    this.logTxn(user, 'CREATE', tx.uid, `${dirWord} مصروف شحن (${vehicle_profit_1.SHIP_KIND_LABEL[dto.shipKind]}) ${amt} ج — عربية ${tx.manifest?.no ?? ''} من خزينة ${tx.treasury?.name ?? ''}`);
                    return tx;
                }
                const freight = await this.freightLink(dto, dir);
                if (target === 'external') {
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
                    this.logTxn(user, 'CREATE', tx.uid, `${dirWord} مصروف خارجي ${amt} ج${catNote} من خزينة ${tx.treasury?.name ?? ''}`);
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
                        ...(dto.manifestId ? { manifest: { connect: { uid: dto.manifestId } } } : {}),
                        ...freight?.data,
                    });
                    const catNote = tx.category?.name ? ` (${tx.category.name})` : '';
                    this.logTxn(user, 'CREATE', tx.uid, `${dirWord} مصروف مخزن ${amt} ج — ${tx.warehouse?.name ?? ''}${catNote} من خزينة ${tx.treasury?.name ?? ''}`);
                    return tx;
                }
                if (target === 'goods') {
                    const { shares, summary: spread } = await this.goodsCostShares(dto);
                    const tx = await this.repo.create({
                        ...eb, date, type: 'مصروف بضاعة',
                        warehouse: dto.warehouseId ? { connect: { uid: dto.warehouseId } } : undefined,
                        treasury: { connect: { uid: dto.treasuryId } },
                        ...treasuryLeg, note: dto.note,
                        goodsCostShares: { create: shares },
                    });
                    this.logTxn(user, 'CREATE', tx.uid, `${dirWord} مصروف بضاعة ${amt} ج${spread ? ` (${spread})` : ''} من خزينة ${tx.treasury?.name ?? ''}`);
                    return tx;
                }
                const tx = await this.repo.create({
                    ...eb, date, type: 'تسوية نقدية',
                    treasury: { connect: { uid: dto.treasuryId } },
                    ...treasuryLeg, note: dto.note,
                });
                this.logTxn(user, 'CREATE', tx.uid, `تسوية نقدية (${dirWord}) ${amt} ج من خزينة ${tx.treasury?.name ?? ''}`);
                return tx;
            }
            case transactions_dto_1.EntryType.TRANSFER: {
                this.requirePart(dto.treasuryId, 'من حساب');
                this.requirePart(dto.treasuryId2, 'إلى حساب');
                const [fromTr, toTr] = await Promise.all([
                    this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId }, select: { currency: true } }),
                    this.prisma.treasuryAccount.findUniqueOrThrow({ where: { uid: dto.treasuryId2 }, select: { currency: true } }),
                ]);
                const currencyMove = fromTr.currency !== toTr.currency;
                const fxRate = currencyMove ? await (0, agent_rate_1.requireAgentRate)(this.prisma, date) : 0;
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
                this.logTxn(user, 'CREATE', transfer.uid, `${type}: ${amt} ج من خزينة ${transfer.treasury?.name ?? ''} إلى خزينة ${transfer.treasury2?.name ?? ''}${recvNote}`);
                return transfer;
            }
            case transactions_dto_1.EntryType.UNKNOWN_COLLECT: {
                this.requirePart(dto.treasuryId, 'الخزينة');
                const tx = await this.repo.create({
                    ...eb, date, type: 'تحصيل مجهول',
                    treasury: { connect: { uid: dto.treasuryId } },
                    cashIn: amt, pending: true, expAmt: dto.transferFee || 0, note: dto.note,
                });
                this.logTxn(user, 'CREATE', tx.uid, `تحصيل مجهول ${amt} ج في خزينة ${tx.treasury?.name ?? ''}`);
                return tx;
            }
            case transactions_dto_1.EntryType.DEPOSIT: {
                this.requirePart(dto.treasuryId, 'الخزنة');
                const tx = await this.repo.create({
                    ...eb, date, type: 'إيداع', treasury: { connect: { uid: dto.treasuryId } }, cashIn: amt, note: dto.note,
                });
                this.logTxn(user, 'CREATE', tx.uid, `إيداع ${amt} ج في خزينة ${tx.treasury?.name ?? ''}`);
                return tx;
            }
            case transactions_dto_1.EntryType.WITHDRAW: {
                this.requirePart(dto.treasuryId, 'الخزنة');
                const tx = await this.repo.create({
                    ...eb, date, type: 'سحب', treasury: { connect: { uid: dto.treasuryId } }, cashOut: amt, note: dto.note,
                });
                this.logTxn(user, 'CREATE', tx.uid, `سحب ${amt} ج من خزينة ${tx.treasury?.name ?? ''}`);
                return tx;
            }
            case transactions_dto_1.EntryType.PARTY_TRANSFER: {
                this.requirePart(dto.partyId, 'الطرف المُحوِّل');
                this.requirePart(dto.partyId2, 'الطرف المستلم');
                if (dto.partyId === dto.partyId2)
                    throw new common_1.BadRequestException('لا يمكن التحويل لنفس الطرف');
                const [from, to] = await Promise.all([
                    this.repo.findPartyByUid(dto.partyId),
                    this.repo.findPartyByUid(dto.partyId2),
                ]);
                if ((from.currency ?? 'EGP') !== (to.currency ?? 'EGP')) {
                    throw new common_1.BadRequestException('لا يمكن التحويل بين حساب بالدولار وحساب بالجنيه');
                }
                const transferGroupId = crypto.randomUUID();
                const [leg1] = await this.repo.createPair({
                    ...eb, date, type: 'تحويل بين أطراف', party: { connect: { uid: dto.partyId } },
                    credit: amt, note: dto.note || `تحويل من ${to.name}`, groupId: transferGroupId,
                }, {
                    ...eb, date, type: 'تحويل بين أطراف', party: { connect: { uid: dto.partyId2 } },
                    debit: amt, note: dto.note || `تحويل إلى ${from.name}`, groupId: transferGroupId,
                });
                this.logTxn(user, 'CREATE', leg1.uid, `تحويل ${amt} ج من ${from.name} إلى ${to.name}`);
                return { ok: true };
            }
            case transactions_dto_1.EntryType.ADJUST: {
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
                throw new common_1.BadRequestException('نوع حركة غير معروف');
        }
    }
    pendingList() { return this.repo.pendingList(); }
    async resolve(id, dto, user) {
        const txn = await this.repo.findByUid(id);
        if (!txn.pending)
            throw new common_1.BadRequestException('هذه الحركة ليست معلّقة');
        if (txn.treasury?.uid)
            await this.checkPartyTreasury(dto.partyId, txn.treasury.uid);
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
        this.logTxn(user, 'UPDATE', updated.uid, `ترحيل تحصيل مجهول ${Number(txn.cashIn)} ج إلى العميل ${updated.party?.name ?? ''}${feeNote}`);
        return updated;
    }
    async update(id, dto, user) {
        const before = await this.repo.findByUid(id);
        this.requireTreasuryAllowed(before.treasury?.uid, user);
        this.requireTreasuryAllowed(before.treasury2?.uid, user);
        if (dto.treasuryId)
            this.requireTreasuryAllowed(dto.treasuryId, user);
        const amountOf = (t) => Number(t.debit) || Number(t.credit) || Number(t.cashIn) || Number(t.cashOut) || Number(t.expAmt) || 0;
        const day = (d) => new Date(d).toISOString().slice(0, 10);
        const amountChanged = dto.amount !== undefined && dto.amount > 0 && Math.abs(dto.amount - amountOf(before)) > 0.0001;
        const dateChanged = dto.date !== undefined && day(dto.date) !== day(before.date);
        const partyChanged = dto.partyId !== undefined && (dto.partyId || null) !== (before.party?.uid ?? null);
        const treasuryChanged = dto.treasuryId !== undefined && (dto.treasuryId || null) !== (before.treasury?.uid ?? null);
        const moneyChanged = amountChanged || dateChanged || partyChanged || treasuryChanged;
        const owner = (0, txn_owner_1.txnOwner)(before);
        if (owner && moneyChanged) {
            throw new common_1.BadRequestException(`هذه الحركة مسجّلة من ${owner}. عدّلها من ${owner}، ويمكن تعديل البيان فقط من هنا`);
        }
        if (moneyChanged && (await this.prisma.loanReturn.count({ where: { txId: before.id } }))) {
            throw new common_1.BadRequestException('هذه الحركة رد سلفة. احذف الرد وسجّله من جديد من شاشة السلف');
        }
        if (treasuryChanged && dto.treasuryId && before.treasury) {
            const t = await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } });
            if (t && t.currency !== before.treasury.currency)
                throw new common_1.BadRequestException('لا يمكن نقل الحركة إلى خزنة بعملة مختلفة');
        }
        if (partyChanged && dto.partyId && before.party) {
            const p = await this.prisma.party.findUnique({ where: { uid: dto.partyId }, select: { currency: true } });
            if (p && p.currency !== before.party.currency)
                throw new common_1.BadRequestException('لا يمكن نقل الحركة إلى حساب بعملة مختلفة');
        }
        if (dto.partyId || dto.treasuryId) {
            const partyUid = dto.partyId || before.party?.uid;
            const treasuryUid = dto.treasuryId || before.treasury?.uid;
            if (partyUid && treasuryUid) {
                const hasRate = (Number(before.cashOut) || Number(before.cashIn) || 0) !== (Number(before.debit) || Number(before.credit) || 0);
                await this.checkPartyTreasury(partyUid, treasuryUid, hasRate);
            }
        }
        const after = await this.repo.update(id, dto);
        if (moneyChanged)
            await this.syncLinked(before, after, { amountChanged, dateChanged });
        const diff = this.diffTxn(before, after);
        this.logTxn(user, 'UPDATE', after.uid, `تعديل حركة: ${after.type}`, diff);
        return after;
    }
    async remove(id, user) {
        const txn = await this.repo.findByUid(id);
        this.requireTreasuryAllowed(txn.treasury?.uid, user);
        this.requireTreasuryAllowed(txn.treasury2?.uid, user);
        const owner = (0, txn_owner_1.txnOwner)(txn);
        if (owner)
            throw new common_1.BadRequestException(`هذه الحركة مسجّلة من ${owner}. احذفها من ${owner}`);
        const usdOut = await this.prisma.dollarAgentTx.count({ where: { txId: txn.id, type: 'USD_OUT' } });
        const removed = await this.repo.remove(id);
        if (usdOut)
            await (0, agent_rate_1.repriceAgentRows)(this.prisma);
        return removed;
    }
    async syncLinked(before, after, ch) {
        const amount = Number(after.debit) || Number(after.credit) || Number(after.cashIn) || Number(after.cashOut) || 0;
        const date = after.date;
        const pay = {};
        if (ch.amountChanged)
            pay.amount = amount;
        if (ch.dateChanged)
            pay.date = date;
        if (Object.keys(pay).length) {
            await this.prisma.driverPayment.updateMany({ where: { txId: before.id }, data: pay });
            await this.prisma.driverAdvance.updateMany({ where: { txId: before.id }, data: pay });
        }
        if (ch.amountChanged && before.type === 'truckDelay') {
            await this.prisma.driverTrip.updateMany({ where: { delayTxId: before.id }, data: { delayFee: Number(after.debit) || amount } });
        }
        if (before.groupId) {
            const legs = await this.prisma.transaction.findMany({
                where: { groupId: before.groupId, id: { not: before.id } },
                select: { id: true, type: true, debit: true, credit: true, cashIn: true, cashOut: true, expAmt: true },
            });
            const oldAmount = Number(before.debit) || Number(before.credit) || Number(before.cashIn) || Number(before.cashOut) || Number(before.expAmt) || 0;
            for (const l of legs) {
                const data = {};
                if (ch.dateChanged)
                    data.date = date;
                if (ch.amountChanged && l.type !== 'رسوم نقل') {
                    for (const f of ['debit', 'credit', 'cashIn', 'cashOut', 'expAmt']) {
                        if (Math.abs((Number(l[f]) || 0) - oldAmount) < 0.0001 && oldAmount > 0)
                            data[f] = amount;
                    }
                }
                if (Object.keys(data).length)
                    await this.prisma.transaction.update({ where: { id: l.id }, data });
            }
        }
        const usdOut = await this.prisma.dollarAgentTx.count({ where: { txId: before.id, type: 'USD_OUT' } });
        if ((before.agentPriced && ch.dateChanged) || usdOut)
            await (0, agent_rate_1.repriceAgentRows)(this.prisma);
    }
    async goodsCostShares(dto) {
        const mode = dto.goodsMode;
        const targets = [];
        let summary = '';
        if (mode === 'invoices' && dto.invoiceIds?.length) {
            const items = await this.prisma.invoiceItem.findMany({
                where: { invoice: { uid: { in: dto.invoiceIds }, kind: 'PURCHASE', fake: false, pending: false }, product: { service: false } },
                select: { qty: true, invoiceId: true, productId: true },
            });
            for (const it of items)
                targets.push({ invoiceId: it.invoiceId, productId: it.productId, weight: it.qty > 0 ? it.qty : 1 });
            summary = `موزّع على ${dto.invoiceIds.length} فاتورة`;
        }
        else if ((mode === 'products' || mode === 'count') && dto.goodsItems?.length) {
            for (const gi of dto.goodsItems) {
                if (!gi?.productId)
                    continue;
                const item = await this.prisma.invoiceItem.findFirst({
                    where: { product: { uid: gi.productId }, invoice: { kind: 'PURCHASE', fake: false, pending: false } },
                    orderBy: [{ invoice: { date: 'desc' } }, { id: 'desc' }],
                    select: { invoiceId: true, productId: true },
                });
                if (item)
                    targets.push({ ...item, weight: mode === 'count' ? (gi.count && gi.count > 0 ? gi.count : 1) : 1 });
            }
            summary = `موزّع على ${targets.length} صنف`;
        }
        const totalWeight = targets.reduce((s, t) => s + t.weight, 0);
        if (totalWeight <= 0)
            return { shares: [{ fraction: 1 }], summary: 'بدون توزيع على أصناف' };
        const shares = targets.map((t) => ({
            invoice: { connect: { id: t.invoiceId } },
            product: { connect: { id: t.productId } },
            fraction: t.weight / totalWeight,
        }));
        return { shares, summary };
    }
    async checkPartyTreasury(partyUid, treasuryUid, hasRate = false) {
        const [party, treasury] = await Promise.all([
            this.prisma.party.findUnique({ where: { uid: partyUid }, select: { currency: true } }),
            this.prisma.treasuryAccount.findUnique({ where: { uid: treasuryUid }, select: { currency: true } }),
        ]);
        if (!party || !treasury)
            return false;
        (0, currency_guard_1.assertCashCurrency)(party.currency, treasury.currency, hasRate);
        return party.currency === treasury.currency;
    }
    async freightLines(search) {
        const words = (0, settlement_items_repository_1.normalizeAr)(search ?? '').split(/\s+/).filter(Boolean);
        if (!words.length)
            return [];
        const products = await this.prisma.product.findMany({ where: { service: false }, select: { id: true, name: true } });
        const ids = products.filter((p) => { const n = (0, settlement_items_repository_1.normalizeAr)(p.name); return words.every((w) => n.includes(w)); }).map((p) => p.id);
        if (!ids.length)
            return [];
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
        const rows = new Map();
        for (const it of items) {
            const key = `${it.invoice.uid}:${it.product.uid}`;
            const row = rows.get(key);
            if (row) {
                row.qty += it.qty;
                continue;
            }
            rows.set(key, {
                invoiceId: it.invoice.uid, invoiceNo: it.invoice.no, date: it.invoice.date, supplierName: it.invoice.party?.name ?? '',
                productId: it.product.uid, productName: it.product.name, unit: it.product.unit ?? null, qty: it.qty,
            });
        }
        return [...rows.values()].slice(0, 50);
    }
    async freightLink(dto, dir) {
        if (!dto.freightInvoiceId && !dto.freightProductId)
            return null;
        if (dir !== 'out' || (dto.cashTarget !== 'external' && dto.cashTarget !== 'warehouse')) {
            throw new common_1.BadRequestException('تحميل الناولون على صنف متاح في صرف المصاريف فقط');
        }
        if (!dto.freightInvoiceId || !dto.freightProductId)
            throw new common_1.BadRequestException('اختر الصنف وفاتورة الشراء');
        const item = await this.prisma.invoiceItem.findFirst({
            where: { product: { uid: dto.freightProductId }, invoice: { uid: dto.freightInvoiceId, kind: 'PURCHASE', fake: false, pending: false } },
            select: { productId: true, invoiceId: true, product: { select: { name: true } }, invoice: { select: { no: true } } },
        });
        if (!item)
            throw new common_1.BadRequestException('الصنف غير موجود في فاتورة الشراء المحددة');
        const treasury = dto.treasuryId
            ? await this.prisma.treasuryAccount.findUnique({ where: { uid: dto.treasuryId }, select: { currency: true } })
            : null;
        if (treasury?.currency === 'USD')
            throw new common_1.BadRequestException('تحميل الناولون على صنف يتم من خزنة بالجنيه');
        return {
            note: `ناولون داخلي على ${item.product.name} — فاتورة شراء #${item.invoice.no}`,
            data: { freightInvoice: { connect: { id: item.invoiceId } }, freightProduct: { connect: { id: item.productId } } },
        };
    }
    requirePart(value, label) {
        if (!value)
            throw new common_1.BadRequestException(`اختر ${label}`);
    }
    async resolvePerson(dto) {
        const name = (dto.holderName || '').trim();
        if (name) {
            const existing = await this.prisma.party.findFirst({ where: { name, role: 'PERSON' }, select: { uid: true, name: true } });
            if (existing)
                return existing;
            return this.prisma.party.create({ data: { name, role: 'PERSON' }, select: { uid: true, name: true } });
        }
        if (dto.partyId) {
            const p = await this.prisma.party.findUnique({ where: { uid: dto.partyId }, select: { uid: true, name: true } });
            if (p)
                return p;
        }
        throw new common_1.BadRequestException('اكتب اسم صاحب العهدة');
    }
    requireTreasuryAllowed(treasuryUid, user) {
        if (!treasuryUid || !user || user.admin)
            return;
        const allowed = user.treasuryIds ?? [];
        if (allowed.length && !allowed.includes(treasuryUid)) {
            throw new common_1.ForbiddenException('غير مصرح لك بالتعامل مع هذه الخزينة');
        }
    }
    logTxn(user, action, entityUid, summary, diff) {
        if (!user?.name)
            return;
        void (async () => {
            const txn = entityUid
                ? await this.prisma.transaction.findUnique({ where: { uid: entityUid }, select: { date: true } }).catch(() => null)
                : null;
            const note = (0, local_day_1.backdateNote)(txn?.date);
            await this.prisma.auditLog.create({
                data: {
                    userName: user.name,
                    action,
                    entity: 'transactions',
                    entityUid,
                    summary: summary != null ? summary + note + (user.via ? ` — ${user.via}` : '') : note ? note.slice(3) : null,
                    ...(diff && Object.keys(diff).length ? { diff } : {}),
                    ...(action === 'UPDATE' && !user.admin ? { reviewStatus: 'PENDING' } : {}),
                },
            });
        })().catch(() => undefined);
    }
    diffTxn(before, after) {
        const changes = {};
        const amtOf = (t) => t.debit || t.credit || t.cashIn || t.cashOut || 0;
        const beforeAmt = amtOf(before);
        const afterAmt = amtOf(after);
        if (beforeAmt !== afterAmt)
            changes['المبلغ'] = { from: beforeAmt, to: afterAmt };
        const dateOf = (t) => new Date(t.date).toISOString().slice(0, 10);
        if (dateOf(before) !== dateOf(after))
            changes['التاريخ'] = { from: dateOf(before), to: dateOf(after) };
        const beforeNote = before.note ?? null;
        const afterNote = after.note ?? null;
        if (beforeNote !== afterNote)
            changes['ملاحظة'] = { from: beforeNote, to: afterNote };
        const beforeParty = before.party?.name ?? null;
        const afterParty = after.party?.name ?? null;
        if (beforeParty !== afterParty)
            changes['الطرف'] = { from: beforeParty, to: afterParty };
        const beforeTreasury = before.treasury?.name ?? null;
        const afterTreasury = after.treasury?.name ?? null;
        if (beforeTreasury !== afterTreasury)
            changes['الخزينة'] = { from: beforeTreasury, to: afterTreasury };
        return changes;
    }
};
exports.TransactionsService = TransactionsService;
exports.TransactionsService = TransactionsService = TransactionsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [transactions_repository_1.TransactionsRepository,
        prisma_service_1.PrismaService])
], TransactionsService);
//# sourceMappingURL=transactions.service.js.map