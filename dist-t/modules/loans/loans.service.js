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
Object.defineProperty(exports, "__esModule", { value: true });
exports.LoansService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const transaction_cascade_1 = require("../../common/transaction-cascade");
const loans_repository_1 = require("./loans.repository");
let LoansService = class LoansService {
    constructor(repo, prisma) {
        this.repo = repo;
        this.prisma = prisma;
    }
    async create(dto) {
        const product = await this.repo.findProductByUid(dto.productId);
        if (!product)
            throw new common_1.NotFoundException('الصنف غير موجود');
        const warehouse = await this.repo.findWarehouseByUid(dto.warehouseId);
        if (!warehouse)
            throw new common_1.NotFoundException('المخزن غير موجود');
        let partyId = null;
        let resolvedName = dto.borrowerName?.trim() ?? '';
        if (dto.partyId) {
            const party = await this.repo.findPartyByUid(dto.partyId);
            if (party) {
                partyId = party.id;
                if (!resolvedName)
                    resolvedName = party.name;
            }
        }
        if (!resolvedName && !partyId)
            throw new common_1.BadRequestException('يجب تحديد المستعير');
        return this.repo.createLoan({
            date: new Date(dto.date),
            borrowerName: resolvedName || null,
            partyId,
            qty: dto.qty,
            note: dto.note ?? null,
            productId: product.id,
            warehouseId: warehouse.id,
            status: 'OPEN',
        });
    }
    async findAll(opts) {
        const where = {};
        if (opts.warehouseId) {
            const wh = await this.repo.findWarehouseByUid(opts.warehouseId);
            if (wh)
                where.warehouseId = wh.id;
        }
        if (opts.status)
            where.status = opts.status;
        return this.repo.findAll(where);
    }
    async returnLoan(uid, dto) {
        const loan = await this.repo.findByUid(uid);
        if (!loan)
            throw new common_1.NotFoundException('العارية غير موجودة');
        if (loan.status !== 'OPEN')
            throw new common_1.BadRequestException('تم استرداد هذه العارية مسبقًا');
        const remaining = loan.qty - (loan.returnedQty ?? 0) - (loan.cashReturnedQty ?? 0);
        if (dto.returnedQty > remaining + 0.001)
            throw new common_1.BadRequestException('الكمية أكبر من المتبقية (' + remaining + ')');
        if ((dto.returnType === 'CASH' || dto.returnType === 'DEBT') && (!dto.pricePerUnit || dto.pricePerUnit <= 0))
            throw new common_1.BadRequestException('يجب تحديد سعر القطعة');
        if (dto.returnType === 'CASH' && !dto.treasuryId)
            throw new common_1.BadRequestException('يجب اختيار الخزنة');
        const isGoods = dto.returnType === 'GOODS';
        const newGoodsReturned = (loan.returnedQty ?? 0) + (isGoods ? dto.returnedQty : 0);
        const newCashReturned = (loan.cashReturnedQty ?? 0) + (!isGoods ? dto.returnedQty : 0);
        const isFull = newGoodsReturned + newCashReturned >= loan.qty - 0.001;
        const closingReturnType = newGoodsReturned > 0 && newCashReturned > 0 ? 'MIXED' :
            newCashReturned > 0 ? dto.returnType : 'GOODS';
        const borrowerLabel = loan.party?.name ?? loan.borrowerName ?? '';
        const productName = loan.product?.name ?? '';
        let txId = null;
        if (dto.returnType === 'CASH') {
            const treasury = await this.repo.findTreasuryByUid(dto.treasuryId);
            if (!treasury)
                throw new common_1.BadRequestException('الخزنة غير موجودة');
            const tx = await this.repo.createCashReturnTx({
                date: new Date(dto.returnDate),
                cashIn: dto.returnedQty * dto.pricePerUnit,
                treasuryId: treasury.id,
                borrowerLabel, productName,
                qty: dto.returnedQty,
                returnNote: dto.returnNote,
            });
            txId = tx.id;
        }
        if (dto.returnType === 'DEBT') {
            let debtPartyId = loan.partyId;
            if (!debtPartyId && dto.debtPartyId) {
                const p = await this.repo.findPartyByUid(dto.debtPartyId);
                debtPartyId = p?.id ?? null;
            }
            if (!debtPartyId)
                throw new common_1.BadRequestException('يجب ربط العارية بعميل أو مورد لتسجيل الدين');
            const tx = await this.repo.createDebtReturnTx({
                date: new Date(dto.returnDate),
                debit: dto.returnedQty * dto.pricePerUnit,
                partyId: debtPartyId,
                productName,
                qty: dto.returnedQty,
                returnNote: dto.returnNote,
            });
            txId = tx.id;
        }
        await this.repo.createLoanReturn({
            loanId: loan.id,
            date: new Date(dto.returnDate),
            returnType: dto.returnType,
            qty: dto.returnedQty,
            pricePerUnit: dto.pricePerUnit ?? null,
            note: dto.returnNote ?? null,
            txId,
        });
        return this.repo.updateLoan(uid, {
            returnedQty: newGoodsReturned,
            cashReturnedQty: newCashReturned,
            returnDate: new Date(dto.returnDate),
            returnNote: dto.returnNote ?? null,
            ...(isFull ? { status: 'RETURNED', returnType: closingReturnType } : {}),
        });
    }
    async remove(uid) {
        const loan = await this.repo.findByUid(uid);
        if (!loan)
            throw new common_1.NotFoundException('العارية غير موجودة');
        if (loan.status !== 'OPEN')
            throw new common_1.BadRequestException('لا يمكن حذف عارية تم استردادها');
        for (const ret of loan.returns ?? []) {
            if (ret.txId)
                await (0, transaction_cascade_1.deleteTransactionAndEffects)(this.prisma, ret.txId);
        }
        return this.repo.remove(uid);
    }
};
exports.LoansService = LoansService;
exports.LoansService = LoansService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [loans_repository_1.LoansRepository,
        prisma_service_1.PrismaService])
], LoansService);
//# sourceMappingURL=loans.service.js.map