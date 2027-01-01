import { LoansService } from './loans.service';
import { CreateLoanDto, ReturnLoanDto } from './dto/loans.dto';
export declare class LoansController {
    private readonly loansService;
    constructor(loansService: LoansService);
    findAll(warehouseId?: string, status?: string): Promise<({
        returns: {
            id: number;
            uid: string;
            createdAt: Date;
            qty: number;
            date: Date;
            note: string | null;
            returnType: string;
            txId: number | null;
            loanId: number;
            pricePerUnit: number | null;
        }[];
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        warehouse: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
        };
        product: {
            id: number;
            uid: string;
            name: string;
            hidden: boolean;
            createdAt: Date;
            updatedAt: Date;
            price: number;
            unit: string | null;
            service: boolean;
            purchasePrice: number;
            salePrice: number;
            pinSale: boolean;
            pinPurchase: boolean;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        productId: number;
        qty: number;
        date: Date;
        partyId: number | null;
        warehouseId: number;
        note: string | null;
        borrowerName: string | null;
        status: string;
        returnType: string | null;
        returnedQty: number;
        cashReturnedQty: number;
        returnDate: Date | null;
        returnNote: string | null;
    })[]>;
    create(dto: CreateLoanDto): Promise<{
        returns: {
            id: number;
            uid: string;
            createdAt: Date;
            qty: number;
            date: Date;
            note: string | null;
            returnType: string;
            txId: number | null;
            loanId: number;
            pricePerUnit: number | null;
        }[];
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        warehouse: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
        };
        product: {
            id: number;
            uid: string;
            name: string;
            hidden: boolean;
            createdAt: Date;
            updatedAt: Date;
            price: number;
            unit: string | null;
            service: boolean;
            purchasePrice: number;
            salePrice: number;
            pinSale: boolean;
            pinPurchase: boolean;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        productId: number;
        qty: number;
        date: Date;
        partyId: number | null;
        warehouseId: number;
        note: string | null;
        borrowerName: string | null;
        status: string;
        returnType: string | null;
        returnedQty: number;
        cashReturnedQty: number;
        returnDate: Date | null;
        returnNote: string | null;
    }>;
    returnLoan(id: string, dto: ReturnLoanDto): Promise<{
        returns: {
            id: number;
            uid: string;
            createdAt: Date;
            qty: number;
            date: Date;
            note: string | null;
            returnType: string;
            txId: number | null;
            loanId: number;
            pricePerUnit: number | null;
        }[];
        party: {
            uid: string;
            name: string;
            role: import(".prisma/client").$Enums.PartyRole;
        } | null;
        warehouse: {
            id: number;
            uid: string;
            name: string;
            createdAt: Date;
            updatedAt: Date;
        };
        product: {
            id: number;
            uid: string;
            name: string;
            hidden: boolean;
            createdAt: Date;
            updatedAt: Date;
            price: number;
            unit: string | null;
            service: boolean;
            purchasePrice: number;
            salePrice: number;
            pinSale: boolean;
            pinPurchase: boolean;
        };
    } & {
        id: number;
        uid: string;
        createdAt: Date;
        productId: number;
        qty: number;
        date: Date;
        partyId: number | null;
        warehouseId: number;
        note: string | null;
        borrowerName: string | null;
        status: string;
        returnType: string | null;
        returnedQty: number;
        cashReturnedQty: number;
        returnDate: Date | null;
        returnNote: string | null;
    }>;
    remove(id: string): Promise<{
        id: number;
        uid: string;
        createdAt: Date;
        productId: number;
        qty: number;
        date: Date;
        partyId: number | null;
        warehouseId: number;
        note: string | null;
        borrowerName: string | null;
        status: string;
        returnType: string | null;
        returnedQty: number;
        cashReturnedQty: number;
        returnDate: Date | null;
        returnNote: string | null;
    }>;
}
