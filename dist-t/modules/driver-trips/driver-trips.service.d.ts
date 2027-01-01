import { AddPaymentDto, CreateDriverTripDto, PatchWeightDiffDto, SetArrivalDto, UpdateDriverTripDto } from './dto/driver-trips.dto';
import { DriverTripsRepository } from './driver-trips.repository';
import { DriversService } from '../drivers/drivers.service';
import { AppConfigService } from '../config/config.service';
import { PrismaService } from '../../prisma/prisma.service';
export declare class DriverTripsService {
    private repo;
    private driversService;
    private configService;
    private prisma;
    constructor(repo: DriverTripsRepository, driversService: DriversService, configService: AppConfigService, prisma: PrismaService);
    create(dto: CreateDriverTripDto, createdById?: number): Promise<{
        collectedFreight: number;
        collectedLines: {
            name: string;
            total: number;
        }[];
        tripProfit: number;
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
    }>;
    findAll(filters: {
        status?: string;
        pendingBalance?: boolean;
    }): Promise<{
        collectedFreight: number;
        collectedLines: {
            name: string;
            total: number;
        }[];
        tripProfit: number;
        totalFreightPaid: number;
        totalDelayPaid: number;
        totalAdvancePaid: number;
        totalWeightDiffPaid: number;
        remainingFreight: number;
        remainingDelay: number;
        remainingWeightDiff: number;
        trulyClosed: boolean;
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
    }[]>;
    findOne(uid: string): Promise<{
        collectedFreight: number;
        collectedLines: {
            name: string;
            total: number;
        }[];
        tripProfit: number;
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
    }>;
    invoiceCandidates(uid: string): Promise<any[]>;
    linkInvoice(uid: string, invoiceUid: string | null, dealUid?: string | null): Promise<{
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
    }>;
    private linkInvoiceRaw;
    private assertManifestFollows;
    update(uid: string, dto: UpdateDriverTripDto): Promise<{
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
    }>;
    addPayment(uid: string, dto: AddPaymentDto, createdById?: number): Promise<{
        collectedFreight: number;
        collectedLines: {
            name: string;
            total: number;
        }[];
        tripProfit: number;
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
    }>;
    deletePayment(uid: string, payUid: string): Promise<{
        collectedFreight: number;
        collectedLines: {
            name: string;
            total: number;
        }[];
        tripProfit: number;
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
    }>;
    setArrival(uid: string, dto: SetArrivalDto): Promise<{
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
    }>;
    updateWeightDiff(uid: string, dto: PatchWeightDiffDto): Promise<{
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
    }>;
    remove(uid: string): Promise<{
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
    }>;
}
