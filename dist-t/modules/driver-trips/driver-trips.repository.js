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
exports.DriverTripsRepository = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const doc_link_1 = require("../../common/doc-link");
const transaction_cascade_1 = require("../../common/transaction-cascade");
const invoiceServiceItems = {
    where: { product: { service: true } },
    select: { qty: true, price: true, product: { select: { name: true } } },
};
const invoiceCharges = {
    select: { qty: true, price: true, chargeType: { select: { name: true } } },
};
const include = {
    manifest: { select: { uid: true, no: true } },
    party: { select: { uid: true, name: true } },
    payments: { orderBy: { date: 'asc' } },
    invoice: { select: { uid: true, no: true, date: true, items: invoiceServiceItems, charges: invoiceCharges } },
    deal: { select: { uid: true, no: true, date: true, charges: invoiceCharges } },
};
let DriverTripsRepository = class DriverTripsRepository {
    constructor(prisma) {
        this.prisma = prisma;
    }
    findManifestByUid(uid) {
        return this.prisma.manifest.findUnique({ where: { uid } });
    }
    findPartyByUid(uid) {
        return this.prisma.party.findUnique({ where: { uid } });
    }
    findTreasuryByUid(uid) {
        return this.prisma.treasuryAccount.findUnique({ where: { uid } });
    }
    createTrip(data) {
        return this.prisma.driverTrip.create({ data, include });
    }
    createPayment(data) {
        return this.prisma.driverPayment.create({ data });
    }
    createTreasuryTx(data) {
        return this.prisma.transaction.create({ data });
    }
    createPaymentWithTreasuryTx(payment, treasuryTx) {
        return this.prisma.$transaction(async (tx) => {
            const createdTx = treasuryTx ? await tx.transaction.create({ data: treasuryTx }) : null;
            return tx.driverPayment.create({ data: { ...payment, txId: createdTx?.id ?? null } });
        });
    }
    findAll() {
        return this.prisma.driverTrip.findMany({ include, orderBy: { createdAt: 'desc' } });
    }
    findByUid(uid) {
        return this.prisma.driverTrip.findUnique({ where: { uid }, include });
    }
    update(uid, data) {
        return this.prisma.driverTrip.update({ where: { uid }, data, include });
    }
    findInvoiceByUid(uid) {
        return this.prisma.invoice.findUnique({ where: { uid }, include: doc_link_1.HOLDERS });
    }
    findDealByUid(uid) {
        return this.prisma.deal.findUnique({ where: { uid }, include: doc_link_1.HOLDERS });
    }
    candidateDeals(partyId, currentDealId) {
        return this.prisma.deal.findMany({
            where: {
                clientId: partyId,
                charges: { some: {} },
                OR: [
                    { driverTrip: { is: null } },
                    ...(currentDealId ? [{ id: currentDealId }] : []),
                ],
            },
            select: { uid: true, no: true, date: true, charges: invoiceCharges, ...doc_link_1.HOLDERS },
            orderBy: { date: 'desc' },
            take: 50,
        });
    }
    candidateInvoices(partyId, currentInvoiceId) {
        return this.prisma.invoice.findMany({
            where: {
                partyId,
                kind: 'SALE',
                fake: false, pending: false,
                AND: [{ OR: [{ items: { some: { product: { service: true } } } }, { charges: { some: {} } }] }],
                OR: [
                    { driverTrip: { is: null } },
                    ...(currentInvoiceId ? [{ id: currentInvoiceId }] : []),
                ],
            },
            select: { uid: true, no: true, date: true, items: invoiceServiceItems, charges: invoiceCharges, ...doc_link_1.HOLDERS },
            orderBy: { date: 'desc' },
            take: 50,
        });
    }
    findPaymentByUid(uid) {
        return this.prisma.driverPayment.findUnique({ where: { uid } });
    }
    async deletePayment(uid) {
        const payment = await this.prisma.driverPayment.findUniqueOrThrow({ where: { uid } });
        if (payment.txId) {
            await (0, transaction_cascade_1.deleteTransactionAndEffects)(this.prisma, payment.txId);
        }
        else {
            await this.prisma.driverPayment.delete({ where: { uid } });
        }
    }
    createDelayTx(data) {
        return this.prisma.transaction.create({ data });
    }
    updateTransactionById(id, debit) {
        return this.prisma.transaction.update({ where: { id }, data: { debit } });
    }
    updateTransactionAmountDate(id, debit, date, note) {
        return this.prisma.transaction.update({ where: { id }, data: { debit, date, ...(note ? { note } : {}) } });
    }
    deleteTransaction(id) {
        return (0, transaction_cascade_1.deleteTransactionAndEffects)(this.prisma, id);
    }
    remove(uid) {
        return this.prisma.driverTrip.delete({ where: { uid } });
    }
};
exports.DriverTripsRepository = DriverTripsRepository;
exports.DriverTripsRepository = DriverTripsRepository = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], DriverTripsRepository);
//# sourceMappingURL=driver-trips.repository.js.map