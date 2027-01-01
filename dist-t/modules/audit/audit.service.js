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
exports.AuditService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma/prisma.service");
const audit_repository_1 = require("./audit.repository");
const manifest_costs_1 = require("../../common/manifest-costs");
const REVERTIBLE = {
    parties: { model: 'party', fields: ['name', 'phone'] },
    manifests: { model: 'manifest', fields: ['clientName', 'driverName', 'vehicleNo', 'trailerNo', 'note'] },
    products: { model: 'product', fields: ['name', 'unit'] },
    'driver-trips': { model: 'driverTrip', fields: ['driverName', 'agreedFreight', 'note'] },
    treasury: { model: 'treasuryAccount', fields: ['name', 'opening'] },
    warehouses: { model: 'warehouse', fields: ['name'] },
    'expense-categories': { model: 'expenseCategory', fields: ['name'] },
    drivers: { model: 'driver', fields: ['name', 'phone', 'phone2', 'vehicleNo', 'trailerNo', 'note'] },
    orders: { model: 'order', fields: ['name', 'phone', 'note'] },
};
let AuditService = class AuditService {
    constructor(repo, prisma) {
        this.repo = repo;
        this.prisma = prisma;
    }
    findAll(q, user, action, review) {
        return this.repo.findAll(q, user, action, review);
    }
    async review(auditUid, status, reviewedBy) {
        const log = await this.repo.findOneByUid(auditUid);
        if (log.action !== 'UPDATE' || log.reviewStatus !== 'PENDING') {
            throw new common_1.BadRequestException('هذا التعديل لا يحتاج مراجعة، أو تمت مراجعته بالفعل');
        }
        let reverted = false;
        if (status === 'REJECTED' && REVERTIBLE[log.entity] && log.entityUid && log.diff) {
            await this.revertUpdate(log.entity, log.entityUid, log.diff);
            reverted = true;
        }
        await this.repo.markReviewed(auditUid, status, reviewedBy);
        return { ok: true, reverted };
    }
    async revertUpdate(entity, uid, diff) {
        const { model, fields } = REVERTIBLE[entity];
        const delegate = this.prisma[model];
        const keys = Object.keys(diff).filter((k) => fields.includes(k));
        if (!keys.length)
            return;
        const current = await delegate.findUnique({ where: { uid }, select: Object.fromEntries(keys.map((k) => [k, true])) });
        if (!current)
            throw new common_1.BadRequestException('العنصر غير موجود. ربما تم حذفه بعد التعديل');
        const changedSince = keys.some((k) => (current[k] ?? null) !== (diff[k].to ?? null));
        if (changedSince) {
            throw new common_1.BadRequestException('تم تعديل هذا العنصر مرة أخرى بعد هذا التعديل. صحّحه يدوياً من شاشته');
        }
        await delegate.update({
            where: { uid },
            data: Object.fromEntries(keys.map((k) => [k, diff[k].from])),
        });
    }
    findTrash(q) {
        return this.repo.findTrash(q);
    }
    async undo(auditUid) {
        const log = await this.repo.findOneByUid(auditUid);
        if (log.action === 'CREATE') {
            if (!log.entityUid)
                throw new common_1.BadRequestException('لا يوجد رابط للحركة');
            await this.deleteEntityByUid(log.entity, log.entityUid);
            await this.repo.deleteByUid(auditUid);
            return { ok: true };
        }
        if (log.action === 'DELETE') {
            if (!log.snapshot)
                throw new common_1.BadRequestException('لا توجد بيانات محفوظة لاسترجاع هذه الحركة');
            await this.restoreEntity(log.entity, log.snapshot);
            await this.repo.deleteByUid(auditUid);
            return { ok: true };
        }
        throw new common_1.BadRequestException('التراجع عن التعديلات غير مدعوم حالياً');
    }
    deleteEntityByUid(entity, uid) {
        const map = {
            transactions: () => this.prisma.transaction.delete({ where: { uid } }),
            invoices: () => this.prisma.invoice.delete({ where: { uid } }),
            deals: () => this.prisma.deal.delete({ where: { uid } }),
            manifests: async () => {
                await this.prisma.transaction.deleteMany({ where: { manifest: { uid }, manifestAuto: { not: null } } });
                return this.prisma.manifest.delete({ where: { uid } });
            },
            'driver-trips': () => this.prisma.driverTrip.delete({ where: { uid } }),
            parties: () => this.prisma.party.delete({ where: { uid } }),
            products: () => this.prisma.product.delete({ where: { uid } }),
            'expense-categories': () => this.prisma.expenseCategory.delete({ where: { uid } }),
            adjustments: () => this.prisma.adjustment.delete({ where: { uid } }),
            treasury: () => this.prisma.treasuryAccount.delete({ where: { uid } }),
            drivers: () => this.prisma.driver.delete({ where: { uid } }),
            warehouses: () => this.prisma.warehouse.delete({ where: { uid } }),
            loans: () => this.prisma.loan.delete({ where: { uid } }),
            orders: () => this.prisma.order.delete({ where: { uid } }),
            requests: () => this.prisma.request.delete({ where: { uid } }),
            'dollar-agents': () => this.prisma.dollarAgent.delete({ where: { uid } }),
        };
        const fn = map[entity];
        if (!fn)
            throw new common_1.BadRequestException(`إلغاء إنشاء "${entity}" غير مدعوم`);
        return fn();
    }
    restoreEntity(entity, snap) {
        switch (entity) {
            case 'invoices': return this.restoreInvoice(snap);
            case 'deals': return this.restoreDeal(snap);
            case 'transactions': return this.restoreTransaction(snap);
            case 'manifests': return this.restoreManifest(snap);
            case 'driver-trips': return this.restoreDriverTrip(snap);
            case 'parties': return this.restoreParty(snap);
            case 'products': return this.restoreProduct(snap);
            case 'expense-categories': return this.restoreExpenseCategory(snap);
            case 'adjustments': return this.restoreAdjustment(snap);
            case 'treasury': return this.restoreTreasury(snap);
            case 'drivers': return this.restoreDriver(snap);
            case 'warehouses': return this.restoreWarehouse(snap);
            case 'loans': return this.restoreLoan(snap);
            case 'orders': return this.restoreOrder(snap);
            case 'requests': return this.restoreRequest(snap);
            case 'dollar-agents': return this.restoreDollarAgent(snap);
            default: throw new common_1.BadRequestException(`استرجاع "${entity}" غير مدعوم`);
        }
    }
    restoreInvoice(snap) {
        const { items = [], transactions: txns = [], id: _id, createdAt: _c, updatedAt: _u, ...inv } = snap;
        return this.prisma.invoice.create({
            data: {
                uid: inv.uid,
                kind: inv.kind,
                no: inv.no,
                date: new Date(inv.date),
                partyId: inv.partyId,
                warehouseId: inv.warehouseId,
                currency: inv.currency ?? 'EGP',
                paid: inv.paid ?? 0,
                treasuryId: inv.treasuryId ?? null,
                note: inv.note ?? null,
                commissionAmount: inv.commissionAmount ?? null,
                commissionTo: inv.commissionTo ?? null,
                items: {
                    createMany: {
                        data: items.map((it) => ({
                            uid: it.uid,
                            productId: it.productId,
                            qty: it.qty,
                            price: it.price,
                        })),
                    },
                },
                transactions: {
                    createMany: {
                        data: txns.map((t) => this.txnData(t)),
                    },
                },
            },
        });
    }
    restoreDeal(snap) {
        const { items = [], charges = [], transactions: txns = [], id: _id, createdAt: _c, updatedAt: _u, ...deal } = snap;
        return this.prisma.deal.create({
            data: {
                uid: deal.uid,
                no: deal.no,
                date: new Date(deal.date),
                clientId: deal.clientId,
                supplierId: deal.supplierId,
                paidIn: deal.paidIn ?? 0,
                paidOut: deal.paidOut ?? 0,
                nawlon: deal.nawlon ?? 0,
                treasuryId: deal.treasuryId ?? null,
                note: deal.note ?? null,
                exchangeRate: deal.exchangeRate ?? null,
                items: {
                    createMany: {
                        data: items.map((it) => ({
                            uid: it.uid,
                            productId: it.productId,
                            qty: it.qty,
                            price: it.price,
                            buyPrice: it.buyPrice ?? 0,
                        })),
                    },
                },
                charges: {
                    createMany: {
                        data: charges.map((c) => ({
                            uid: c.uid,
                            chargeTypeId: c.chargeTypeId,
                            qty: c.qty ?? 1,
                            price: c.price,
                            note: c.note ?? null,
                        })),
                    },
                },
                transactions: {
                    createMany: {
                        data: txns.map((t) => this.txnData(t)),
                    },
                },
            },
        });
    }
    restoreTransaction(snap) {
        const rows = Array.isArray(snap) ? snap : [snap];
        return this.prisma.transaction.createMany({ data: rows.map((t) => this.txnData(t)) });
    }
    async restoreManifest(snap) {
        const { items = [], id: _id, createdAt: _c, updatedAt: _u, invoice: _inv, driverTrips: _dt, ...m } = snap;
        const restored = await this.prisma.manifest.create({
            data: {
                ...m,
                date: new Date(m.date),
                items: {
                    createMany: {
                        data: items.map((it) => ({
                            uid: it.uid,
                            name: it.name,
                            qty: it.qty,
                        })),
                    },
                },
            },
        });
        await (0, manifest_costs_1.syncManifestCosts)(this.prisma, restored.id);
        return restored;
    }
    restoreDriverTrip(snap) {
        const { payments = [], id: _id, createdAt: _c, updatedAt: _u, party: _p, manifest: _m, ...t } = snap;
        return this.prisma.driverTrip.create({
            data: {
                ...t,
                departureDate: new Date(t.departureDate),
                arrivalDate: t.arrivalDate ? new Date(t.arrivalDate) : null,
                payments: {
                    createMany: {
                        data: payments.map((pay) => ({
                            uid: pay.uid,
                            date: new Date(pay.date),
                            amount: pay.amount,
                            paymentType: pay.paymentType ?? 'freight',
                            note: pay.note ?? null,
                        })),
                    },
                },
            },
        });
    }
    async restoreParty(snap) {
        const { transactions: txns = [], requests: reqs = [], id: _id, createdAt: _c, updatedAt: _u, ...p } = snap;
        return this.prisma.$transaction(async (tx) => {
            const party = await tx.party.create({ data: p });
            if (txns.length) {
                await tx.transaction.createMany({
                    data: txns.map((t) => {
                        const { id: _i, partyId: _old, invoice: _inv, deal: _deal, party: _pa, treasury: _tr, treasury2: _t2, category: _cat, ...rest } = t;
                        return { ...rest, partyId: party.id, date: new Date(t.date) };
                    }),
                });
            }
            for (const req of reqs) {
                const { items: reqItems = [], id: _ri, createdAt: _rc, client: _cl, clientId: _old, ...r } = req;
                const restored = await tx.request.create({
                    data: {
                        ...r,
                        clientId: party.id,
                        date: new Date(r.date),
                        doneDate: r.doneDate ? new Date(r.doneDate) : null,
                    },
                });
                if (reqItems.length) {
                    await tx.requestItem.createMany({
                        data: reqItems.map((it) => {
                            const { id: _i, requestId: _old, request: _r, ...itRest } = it;
                            return { ...itRest, requestId: restored.id };
                        }),
                    });
                }
            }
            return party;
        });
    }
    restoreProduct(snap) {
        const { id: _id, createdAt: _c, updatedAt: _u, ...p } = snap;
        return this.prisma.product.create({ data: p });
    }
    restoreExpenseCategory(snap) {
        const { id: _id, createdAt: _c, updatedAt: _u, ...c } = snap;
        return this.prisma.expenseCategory.create({ data: c });
    }
    restoreAdjustment(snap) {
        const { id: _id, createdAt: _c, product: _p, warehouse: _w, ...a } = snap;
        return this.prisma.adjustment.create({ data: { ...a, date: new Date(a.date) } });
    }
    async restoreTreasury(snap) {
        const { id: _id, createdAt: _c, updatedAt: _u, transactions: txns = [], transactionsAlt: txnsAlt = [], invoices: invs = [], deals: dls = [], ...t } = snap;
        const created = await this.prisma.treasuryAccount.create({ data: t });
        await this.prisma.$transaction(async (tx) => {
            if (txns.length)
                await tx.transaction.updateMany({ where: { uid: { in: txns.map((x) => x.uid) } }, data: { treasuryId: created.id } });
            if (txnsAlt.length)
                await tx.transaction.updateMany({ where: { uid: { in: txnsAlt.map((x) => x.uid) } }, data: { treasuryId2: created.id } });
            if (invs.length)
                await tx.invoice.updateMany({ where: { uid: { in: invs.map((x) => x.uid) } }, data: { treasuryId: created.id } });
            if (dls.length)
                await tx.deal.updateMany({ where: { uid: { in: dls.map((x) => x.uid) } }, data: { treasuryId: created.id } });
        });
        return created;
    }
    restoreDriver(snap) {
        const { id: _id, createdAt: _c, updatedAt: _u, ...d } = snap;
        return this.prisma.driver.create({ data: d });
    }
    restoreWarehouse(snap) {
        const { id: _id, createdAt: _c, updatedAt: _u, ...w } = snap;
        return this.prisma.warehouse.create({ data: w });
    }
    restoreLoan(snap) {
        const { returns: rets = [], id: _id, createdAt: _c, party: _p, product: _pr, warehouse: _w, ...l } = snap;
        return this.prisma.loan.create({
            data: {
                ...l,
                date: new Date(l.date),
                returnDate: l.returnDate ? new Date(l.returnDate) : null,
                returns: {
                    createMany: {
                        data: rets.map((r) => {
                            const { id: _i, loanId: _old, loan: _ln, ...rRest } = r;
                            return { ...rRest, date: new Date(r.date) };
                        }),
                    },
                },
            },
        });
    }
    restoreOrder(snap) {
        const { items = [], id: _id, createdAt: _c, party: _p, ...o } = snap;
        return this.prisma.order.create({
            data: {
                ...o,
                date: new Date(o.date),
                items: {
                    createMany: {
                        data: items.map((it) => {
                            const { id: _i, orderId: _old, order: _o, ...itRest } = it;
                            return itRest;
                        }),
                    },
                },
            },
        });
    }
    restoreRequest(snap) {
        const { items = [], id: _id, createdAt: _c, client: _cl, ...r } = snap;
        return this.prisma.request.create({
            data: {
                ...r,
                date: new Date(r.date),
                doneDate: r.doneDate ? new Date(r.doneDate) : null,
                items: {
                    createMany: {
                        data: items.map((it) => {
                            const { id: _i, requestId: _old, request: _r, ...itRest } = it;
                            return itRest;
                        }),
                    },
                },
            },
        });
    }
    restoreDollarAgent(snap) {
        const { txs = [], id: _id, createdAt: _c, updatedAt: _u, ...a } = snap;
        return this.prisma.dollarAgent.create({
            data: {
                ...a,
                txs: {
                    createMany: {
                        data: txs.map((t) => {
                            const { id: _i, agentId: _old, agent: _ag, party: _p, treasury: _tr, ...tRest } = t;
                            return { ...tRest, date: new Date(t.date) };
                        }),
                    },
                },
            },
        });
    }
    txnData(t) {
        const { id, invoiceId: _inv, dealId: _deal, invoice, deal, party, treasury, treasury2, category, ...rest } = t;
        return { ...rest, date: new Date(t.date) };
    }
};
exports.AuditService = AuditService;
exports.AuditService = AuditService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [audit_repository_1.AuditRepository,
        prisma_service_1.PrismaService])
], AuditService);
//# sourceMappingURL=audit.service.js.map