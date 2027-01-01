import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
export declare class DriverTripsRepository {
    private prisma;
    constructor(prisma: PrismaService);
    findManifestByUid(uid: string): Prisma.Prisma__ManifestClient<{
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        invoiceId: number | null;
        no: string;
        date: Date;
        note: string | null;
        dealId: number | null;
        clientName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string | null;
        driverPhone: string | null;
        driverNID: string | null;
        clearingAgent: string | null;
        clearingAgentId: number | null;
        vehicleSource: import(".prisma/client").$Enums.VehicleSource;
        shippingOffice: string | null;
        closedAt: Date | null;
        closedBy: string | null;
        loadingAmount: number | null;
        shiftMode: string | null;
        shiftCartons: number;
        shiftPrice: number | null;
        shiftLabor: number | null;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    findPartyByUid(uid: string): Prisma.Prisma__PartyClient<{
        id: number;
        uid: string;
        name: string;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
        type: import(".prisma/client").$Enums.PartyType | null;
        currency: import(".prisma/client").$Enums.Currency;
        note: string | null;
        linkedPartyId: number | null;
        role: import(".prisma/client").$Enums.PartyRole;
        phone: string | null;
        opening: number;
        isDirectSale: boolean;
        clearanceSupplierId: number | null;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    findTreasuryByUid(uid: string): Prisma.Prisma__TreasuryAccountClient<{
        id: number;
        uid: string;
        name: string;
        createdAt: Date;
        updatedAt: Date;
        currency: import(".prisma/client").$Enums.Currency;
        opening: number;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    createTrip(data: {
        manifestId: number | null;
        partyId: number | null;
        driverName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        clientName: string;
        departureDate: Date;
        agreedFreight: number;
        note: string | null;
    }): Prisma.Prisma__DriverTripClient<{
        manifest: {
            uid: string;
            no: string;
        } | null;
        party: {
            uid: string;
            name: string;
        } | null;
        invoice: {
            uid: string;
            no: string;
            date: Date;
            items: {
                product: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        deal: {
            uid: string;
            no: string;
            date: Date;
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        payments: {
            id: number;
            uid: string;
            createdAt: Date;
            date: Date;
            note: string | null;
            txId: number | null;
            amount: number;
            tripId: number;
            paymentType: string;
        }[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        manifestId: number | null;
        invoiceId: number | null;
        partyId: number | null;
        note: string | null;
        dealId: number | null;
        clientName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string;
        departureDate: Date;
        agreedFreight: number;
        arrivalDate: Date | null;
        delayTxId: number | null;
        delayFee: number;
        weightDiffAmount: number;
        weightDiffTxId: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    createPayment(data: {
        tripId: number;
        date: Date;
        amount: number;
        paymentType: string;
        note: string | null;
    }): Prisma.Prisma__DriverPaymentClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        txId: number | null;
        amount: number;
        tripId: number;
        paymentType: string;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    createTreasuryTx(data: {
        date: Date;
        type: string;
        cashOut: number;
        treasuryId: number;
        note: string;
    }): Prisma.Prisma__TransactionClient<{
        activity: import(".prisma/client").$Enums.Activity;
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        manifestId: number | null;
        shippingPct: number | null;
        debit: number;
        credit: number;
        invoiceId: number | null;
        date: Date;
        partyId: number | null;
        warehouseId: number | null;
        exchangeRate: number;
        pending: boolean;
        treasuryId: number | null;
        note: string | null;
        returnId: number | null;
        clearanceAgentId: number | null;
        treasuryId2: number | null;
        cashIn: number;
        cashOut: number;
        cashIn2: number;
        cashOut2: number;
        expAmt: number;
        dealId: number | null;
        discountId: number | null;
        freightInvoiceId: number | null;
        freightProductId: number | null;
        createdById: number | null;
        partnerItemId: number | null;
        partnerCapitalId: number | null;
        partnerPaymentId: number | null;
        partnerVehicleId: number | null;
        partnerManifestId: number | null;
        partnerTruckId: number | null;
        partnerTruckSaleId: number | null;
        contractorTripId: number | null;
        contractorLoadId: number | null;
        agentPriced: boolean;
        clientNote: string | null;
        shipKind: string | null;
        manifestAuto: string | null;
        groupId: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    createPaymentWithTreasuryTx(payment: {
        tripId: number;
        date: Date;
        amount: number;
        paymentType: string;
        note: string | null;
    }, treasuryTx?: Prisma.TransactionUncheckedCreateInput): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        txId: number | null;
        amount: number;
        tripId: number;
        paymentType: string;
    }>;
    findAll(): Prisma.PrismaPromise<({
        manifest: {
            uid: string;
            no: string;
        } | null;
        party: {
            uid: string;
            name: string;
        } | null;
        invoice: {
            uid: string;
            no: string;
            date: Date;
            items: {
                product: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        deal: {
            uid: string;
            no: string;
            date: Date;
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        payments: {
            id: number;
            uid: string;
            createdAt: Date;
            date: Date;
            note: string | null;
            txId: number | null;
            amount: number;
            tripId: number;
            paymentType: string;
        }[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        manifestId: number | null;
        invoiceId: number | null;
        partyId: number | null;
        note: string | null;
        dealId: number | null;
        clientName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string;
        departureDate: Date;
        agreedFreight: number;
        arrivalDate: Date | null;
        delayTxId: number | null;
        delayFee: number;
        weightDiffAmount: number;
        weightDiffTxId: number | null;
    })[]>;
    findByUid(uid: string): Prisma.Prisma__DriverTripClient<({
        manifest: {
            uid: string;
            no: string;
        } | null;
        party: {
            uid: string;
            name: string;
        } | null;
        invoice: {
            uid: string;
            no: string;
            date: Date;
            items: {
                product: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        deal: {
            uid: string;
            no: string;
            date: Date;
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        payments: {
            id: number;
            uid: string;
            createdAt: Date;
            date: Date;
            note: string | null;
            txId: number | null;
            amount: number;
            tripId: number;
            paymentType: string;
        }[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        manifestId: number | null;
        invoiceId: number | null;
        partyId: number | null;
        note: string | null;
        dealId: number | null;
        clientName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string;
        departureDate: Date;
        agreedFreight: number;
        arrivalDate: Date | null;
        delayTxId: number | null;
        delayFee: number;
        weightDiffAmount: number;
        weightDiffTxId: number | null;
    }) | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    update(uid: string, data: any): Prisma.Prisma__DriverTripClient<{
        manifest: {
            uid: string;
            no: string;
        } | null;
        party: {
            uid: string;
            name: string;
        } | null;
        invoice: {
            uid: string;
            no: string;
            date: Date;
            items: {
                product: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        deal: {
            uid: string;
            no: string;
            date: Date;
            charges: {
                chargeType: {
                    name: string;
                };
                qty: number;
                price: number;
            }[];
        } | null;
        payments: {
            id: number;
            uid: string;
            createdAt: Date;
            date: Date;
            note: string | null;
            txId: number | null;
            amount: number;
            tripId: number;
            paymentType: string;
        }[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        manifestId: number | null;
        invoiceId: number | null;
        partyId: number | null;
        note: string | null;
        dealId: number | null;
        clientName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string;
        departureDate: Date;
        agreedFreight: number;
        arrivalDate: Date | null;
        delayTxId: number | null;
        delayFee: number;
        weightDiffAmount: number;
        weightDiffTxId: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    findInvoiceByUid(uid: string): Prisma.Prisma__InvoiceClient<({
        driverTrip: {
            id: number;
            manifestId: number | null;
            manifest: {
                no: string;
            } | null;
            driverName: string;
        } | null;
        manifests: {
            id: number;
            _count: {
                driverTrips: number;
            };
            no: string;
            vehicleSource: import(".prisma/client").$Enums.VehicleSource;
        }[];
    } & {
        id: number;
        uid: string;
        hidden: boolean;
        createdAt: Date;
        updatedAt: Date;
        discount: number;
        kind: import(".prisma/client").$Enums.InvoiceKind;
        no: string;
        date: Date;
        partyId: number;
        warehouseId: number;
        currency: import(".prisma/client").$Enums.Currency;
        exchangeRate: number | null;
        paid: number;
        fake: boolean;
        pending: boolean;
        treasuryId: number | null;
        note: string | null;
        commissionAmount: number | null;
        commissionTo: string | null;
    }) | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    findDealByUid(uid: string): Prisma.Prisma__DealClient<({
        driverTrip: {
            id: number;
            manifestId: number | null;
            manifest: {
                no: string;
            } | null;
            driverName: string;
        } | null;
        manifests: {
            id: number;
            _count: {
                driverTrips: number;
            };
            no: string;
            vehicleSource: import(".prisma/client").$Enums.VehicleSource;
        }[];
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        updatedAt: Date;
        no: string;
        date: Date;
        exchangeRate: number | null;
        treasuryId: number | null;
        note: string | null;
        clientId: number;
        supplierId: number;
        paidIn: number;
        paidOut: number;
        nawlon: number;
    }) | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    candidateDeals(partyId: number, currentDealId: number | null): Prisma.PrismaPromise<{
        uid: string;
        driverTrip: {
            id: number;
            manifestId: number | null;
            manifest: {
                no: string;
            } | null;
            driverName: string;
        } | null;
        no: string;
        date: Date;
        charges: {
            chargeType: {
                name: string;
            };
            qty: number;
            price: number;
        }[];
        manifests: {
            id: number;
            _count: {
                driverTrips: number;
            };
            no: string;
            vehicleSource: import(".prisma/client").$Enums.VehicleSource;
        }[];
    }[]>;
    candidateInvoices(partyId: number, currentInvoiceId: number | null): Prisma.PrismaPromise<{
        uid: string;
        driverTrip: {
            id: number;
            manifestId: number | null;
            manifest: {
                no: string;
            } | null;
            driverName: string;
        } | null;
        no: string;
        date: Date;
        items: {
            product: {
                name: string;
            };
            qty: number;
            price: number;
        }[];
        charges: {
            chargeType: {
                name: string;
            };
            qty: number;
            price: number;
        }[];
        manifests: {
            id: number;
            _count: {
                driverTrips: number;
            };
            no: string;
            vehicleSource: import(".prisma/client").$Enums.VehicleSource;
        }[];
    }[]>;
    findPaymentByUid(uid: string): Prisma.Prisma__DriverPaymentClient<{
        id: number;
        uid: string;
        createdAt: Date;
        date: Date;
        note: string | null;
        txId: number | null;
        amount: number;
        tripId: number;
        paymentType: string;
    } | null, null, import("@prisma/client/runtime/library").DefaultArgs>;
    deletePayment(uid: string): Promise<void>;
    createDelayTx(data: {
        date: Date;
        type: string;
        debit: number;
        partyId: number;
        note: string;
    }): Prisma.Prisma__TransactionClient<{
        activity: import(".prisma/client").$Enums.Activity;
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        manifestId: number | null;
        shippingPct: number | null;
        debit: number;
        credit: number;
        invoiceId: number | null;
        date: Date;
        partyId: number | null;
        warehouseId: number | null;
        exchangeRate: number;
        pending: boolean;
        treasuryId: number | null;
        note: string | null;
        returnId: number | null;
        clearanceAgentId: number | null;
        treasuryId2: number | null;
        cashIn: number;
        cashOut: number;
        cashIn2: number;
        cashOut2: number;
        expAmt: number;
        dealId: number | null;
        discountId: number | null;
        freightInvoiceId: number | null;
        freightProductId: number | null;
        createdById: number | null;
        partnerItemId: number | null;
        partnerCapitalId: number | null;
        partnerPaymentId: number | null;
        partnerVehicleId: number | null;
        partnerManifestId: number | null;
        partnerTruckId: number | null;
        partnerTruckSaleId: number | null;
        contractorTripId: number | null;
        contractorLoadId: number | null;
        agentPriced: boolean;
        clientNote: string | null;
        shipKind: string | null;
        manifestAuto: string | null;
        groupId: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    updateTransactionById(id: number, debit: number): Prisma.Prisma__TransactionClient<{
        activity: import(".prisma/client").$Enums.Activity;
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        manifestId: number | null;
        shippingPct: number | null;
        debit: number;
        credit: number;
        invoiceId: number | null;
        date: Date;
        partyId: number | null;
        warehouseId: number | null;
        exchangeRate: number;
        pending: boolean;
        treasuryId: number | null;
        note: string | null;
        returnId: number | null;
        clearanceAgentId: number | null;
        treasuryId2: number | null;
        cashIn: number;
        cashOut: number;
        cashIn2: number;
        cashOut2: number;
        expAmt: number;
        dealId: number | null;
        discountId: number | null;
        freightInvoiceId: number | null;
        freightProductId: number | null;
        createdById: number | null;
        partnerItemId: number | null;
        partnerCapitalId: number | null;
        partnerPaymentId: number | null;
        partnerVehicleId: number | null;
        partnerManifestId: number | null;
        partnerTruckId: number | null;
        partnerTruckSaleId: number | null;
        contractorTripId: number | null;
        contractorLoadId: number | null;
        agentPriced: boolean;
        clientNote: string | null;
        shipKind: string | null;
        manifestAuto: string | null;
        groupId: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    updateTransactionAmountDate(id: number, debit: number, date: Date, note?: string): Prisma.Prisma__TransactionClient<{
        activity: import(".prisma/client").$Enums.Activity;
        categoryId: number | null;
        id: number;
        uid: string;
        createdAt: Date;
        type: string;
        manifestId: number | null;
        shippingPct: number | null;
        debit: number;
        credit: number;
        invoiceId: number | null;
        date: Date;
        partyId: number | null;
        warehouseId: number | null;
        exchangeRate: number;
        pending: boolean;
        treasuryId: number | null;
        note: string | null;
        returnId: number | null;
        clearanceAgentId: number | null;
        treasuryId2: number | null;
        cashIn: number;
        cashOut: number;
        cashIn2: number;
        cashOut2: number;
        expAmt: number;
        dealId: number | null;
        discountId: number | null;
        freightInvoiceId: number | null;
        freightProductId: number | null;
        createdById: number | null;
        partnerItemId: number | null;
        partnerCapitalId: number | null;
        partnerPaymentId: number | null;
        partnerVehicleId: number | null;
        partnerManifestId: number | null;
        partnerTruckId: number | null;
        partnerTruckSaleId: number | null;
        contractorTripId: number | null;
        contractorLoadId: number | null;
        agentPriced: boolean;
        clientNote: string | null;
        shipKind: string | null;
        manifestAuto: string | null;
        groupId: string | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
    deleteTransaction(id: number): Promise<void>;
    remove(uid: string): Prisma.Prisma__DriverTripClient<{
        id: number;
        uid: string;
        createdAt: Date;
        manifestId: number | null;
        invoiceId: number | null;
        partyId: number | null;
        note: string | null;
        dealId: number | null;
        clientName: string;
        vehicleNo: string | null;
        vehicleLabel: string | null;
        trailerNo: string | null;
        driverName: string;
        departureDate: Date;
        agreedFreight: number;
        arrivalDate: Date | null;
        delayTxId: number | null;
        delayFee: number;
        weightDiffAmount: number;
        weightDiffTxId: number | null;
    }, never, import("@prisma/client/runtime/library").DefaultArgs>;
}
