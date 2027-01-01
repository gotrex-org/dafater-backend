import { DriverTripsService } from './driver-trips.service';
import { AddPaymentDto, CreateDriverTripDto, LinkInvoiceDto, PatchWeightDiffDto, SetArrivalDto, UpdateDriverTripDto } from './dto/driver-trips.dto';
export declare class DriverTripsController {
    private readonly service;
    constructor(service: DriverTripsService);
    findAll(status?: string, pendingBalance?: string): Promise<{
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
    create(dto: CreateDriverTripDto, user: any): Promise<{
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
    findOne(id: string): Promise<{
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
    update(id: string, dto: UpdateDriverTripDto): Promise<{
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
    invoiceCandidates(id: string): Promise<any[]>;
    linkInvoice(id: string, dto: LinkInvoiceDto): Promise<{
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
    addPayment(id: string, dto: AddPaymentDto, user: any): Promise<{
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
    deletePayment(id: string, payId: string): Promise<{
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
    setArrival(id: string, dto: SetArrivalDto): Promise<{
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
    updateWeightDiff(id: string, dto: PatchWeightDiffDto): Promise<{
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
    remove(id: string): Promise<{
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
