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
exports.LoansRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const include = {
    product: true,
    warehouse: true,
    party: { select: { uid: true, name: true, role: true } },
    returns: { orderBy: { date: 'asc' } },
};
let LoansRepository = class LoansRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findProductByUid(uid) {
        return this.prisma.product.findUnique({ where: { uid } });
    }
    findWarehouseByUid(uid) {
        return this.prisma.warehouse.findUnique({ where: { uid } });
    }
    findPartyByUid(uid) {
        return this.prisma.party.findUnique({ where: { uid } });
    }
    createLoan(data) {
        return this.prisma.loan.create({ data: data, include });
    }
    findAll(where) {
        return this.prisma.loan.findMany({ where, include, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
    }
    findByUid(uid) {
        return this.prisma.loan.findUnique({ where: { uid }, include });
    }
    findTreasuryByUid(uid) {
        return this.prisma.treasuryAccount.findUnique({ where: { uid } });
    }
    async createCashReturnTx(data) {
        return this.prisma.transaction.create({
            data: {
                date: data.date, type: 'loanReturn', cashIn: data.cashIn,
                treasuryId: data.treasuryId,
                note: `استرداد عارية (فلوس) — ${data.borrowerLabel} — ${data.productName} × ${data.qty}${data.returnNote ? ' — ' + data.returnNote : ''}`,
            },
        });
    }
    async createDebtReturnTx(data) {
        return this.prisma.transaction.create({
            data: {
                date: data.date, type: 'loanDebt', debit: data.debit, partyId: data.partyId,
                note: `دين عارية — ${data.productName} × ${data.qty}${data.returnNote ? ' — ' + data.returnNote : ''}`,
            },
        });
    }
    createLoanReturn(data) {
        return this.prisma.loanReturn.create({ data: data });
    }
    updateLoan(uid, data) {
        return this.prisma.loan.update({ where: { uid }, data: data, include });
    }
    remove(uid) {
        return this.prisma.loan.delete({ where: { uid } });
    }
};
exports.LoansRepository = LoansRepository;
exports.LoansRepository = LoansRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], LoansRepository);
//# sourceMappingURL=loans.repository.js.map