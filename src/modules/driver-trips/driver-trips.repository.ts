import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { HOLDERS } from '../../common/doc-link';
import { deleteTransactionAndEffects } from '../../common/transaction-cascade';

// بنود الخدمات (ناولون/تحميل/شفتنة…) على الفاتورة المربوطة — دي اللي بتتحصّل من
// العميل مقابل النقلة، وبتتقارن بـ agreedFreight اللي بيتدفع للسواق.
const invoiceServiceItems = {
  where: { product: { service: true } },
  select: { qty: true, price: true, product: { select: { name: true } } },
} as const;

// بنود الشحن (جدول InvoiceCharge) — المكان الجديد للنولون/التحميل/الشفتنة على الفاتورة.
const invoiceCharges = {
  select: { qty: true, price: true, chargeType: { select: { name: true } } },
} as const;

const include = {
  manifest: { select: { uid: true, no: true } },
  party: { select: { uid: true, name: true } },
  payments: { orderBy: { date: 'asc' as const } },
  invoice: { select: { uid: true, no: true, date: true, items: invoiceServiceItems, charges: invoiceCharges } },
  // أو عملية بيع خارجي بدل الفاتورة — بنود شحنها هي اللي اتحصّلت من العميل.
  deal: { select: { uid: true, no: true, date: true, charges: invoiceCharges } },
};

@Injectable()
export class DriverTripsRepository {
  constructor(private prisma: PrismaService) {}

  findManifestByUid(uid: string) {
    return this.prisma.manifest.findUnique({ where: { uid } });
  }

  findPartyByUid(uid: string) {
    return this.prisma.party.findUnique({ where: { uid } });
  }

  findTreasuryByUid(uid: string) {
    return this.prisma.treasuryAccount.findUnique({ where: { uid } });
  }

  createTrip(data: {
    manifestId: number | null; partyId: number | null; driverName: string;
    vehicleNo: string | null; vehicleLabel: string | null; trailerNo: string | null; clientName: string;
    departureDate: Date; agreedFreight: number; note: string | null;
  }) {
    return this.prisma.driverTrip.create({ data, include });
  }

  createPayment(data: { tripId: number; date: Date; amount: number; paymentType: string; note: string | null }) {
    return this.prisma.driverPayment.create({ data });
  }

  createTreasuryTx(data: { date: Date; type: string; cashOut: number; treasuryId: number; note: string }) {
    return this.prisma.transaction.create({ data });
  }

  // Creates a DriverPayment and (if a treasury tx is given) its paired treasury
  // Transaction atomically, linking them via DriverPayment.txId so deleting
  // either one cascades to the other — see transaction-cascade.ts.
  createPaymentWithTreasuryTx(
    payment: { tripId: number; date: Date; amount: number; paymentType: string; note: string | null },
    treasuryTx?: Prisma.TransactionUncheckedCreateInput,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const createdTx = treasuryTx ? await tx.transaction.create({ data: treasuryTx }) : null;
      return tx.driverPayment.create({ data: { ...payment, txId: createdTx?.id ?? null } });
    });
  }

  findAll() {
    return this.prisma.driverTrip.findMany({ include, orderBy: { createdAt: 'desc' } });
  }

  findByUid(uid: string) {
    return this.prisma.driverTrip.findUnique({ where: { uid }, include });
  }

  update(uid: string, data: any) {
    return this.prisma.driverTrip.update({ where: { uid }, data, include });
  }

  findInvoiceByUid(uid: string) {
    return this.prisma.invoice.findUnique({ where: { uid }, include: HOLDERS });
  }

  findDealByUid(uid: string) {
    return this.prisma.deal.findUnique({ where: { uid }, include: HOLDERS });
  }

  // عمليات البيع الخارجي لنفس العميل اللي عليها بند شحن ولسه متربطتش برحلة تانية.
  candidateDeals(partyId: number, currentDealId: number | null) {
    return this.prisma.deal.findMany({
      where: {
        clientId: partyId,
        charges: { some: {} },
        OR: [
          { driverTrip: { is: null } },
          ...(currentDealId ? [{ id: currentDealId }] : []),
        ],
      },
      select: { uid: true, no: true, date: true, charges: invoiceCharges, ...HOLDERS },
      orderBy: { date: 'desc' },
      take: 50,
    });
  }

  // فواتير البيع بتاعة نفس العميل اللي فيها بند خدمة (ناولون/تحميل…) ولسه متربطتش
  // برحلة تانية — دي اللي بتتعرض عليك عشان تختار منها.
  candidateInvoices(partyId: number, currentInvoiceId: number | null) {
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
      select: { uid: true, no: true, date: true, items: invoiceServiceItems, charges: invoiceCharges, ...HOLDERS },
      orderBy: { date: 'desc' },
      take: 50,
    });
  }

  findPaymentByUid(uid: string) {
    return this.prisma.driverPayment.findUnique({ where: { uid } });
  }

  async deletePayment(uid: string) {
    const payment = await this.prisma.driverPayment.findUniqueOrThrow({ where: { uid } });
    if (payment.txId) {
      // cascades to the paired treasury Transaction, which in turn deletes this payment
      await deleteTransactionAndEffects(this.prisma, payment.txId);
    } else {
      await this.prisma.driverPayment.delete({ where: { uid } });
    }
  }

  createDelayTx(data: { date: Date; type: string; debit: number; partyId: number; note: string }) {
    return this.prisma.transaction.create({ data });
  }

  updateTransactionById(id: number, debit: number) {
    return this.prisma.transaction.update({ where: { id }, data: { debit } });
  }

  updateTransactionAmountDate(id: number, debit: number, date: Date, note?: string) {
    return this.prisma.transaction.update({ where: { id }, data: { debit, date, ...(note ? { note } : {}) } });
  }

  // Retires a delay/weight-diff charge transaction that's no longer owed
  // (e.g. arrival date corrected so the recomputed fee is 0). Also nulls out
  // the driverTrip.delayTxId/weightDiffTxId pointer — see transaction-cascade.ts.
  deleteTransaction(id: number) {
    return deleteTransactionAndEffects(this.prisma, id);
  }

  remove(uid: string) {
    return this.prisma.driverTrip.delete({ where: { uid } });
  }
}
