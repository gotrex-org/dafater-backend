import { PrismaService } from '../../prisma/prisma.service';
import { CreateLoanDto, ReturnLoanDto } from './dto/loans.dto';
import { LoansRepository } from './loans.repository';
export declare class LoansService {
    private repo;
    private prisma;
    constructor(repo: LoansRepository, prisma: PrismaService);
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
    findAll(opts: {
        warehouseId?: string;
        status?: string;
    }): Promise<({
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
    returnLoan(uid: string, dto: ReturnLoanDto): Promise<{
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
    remove(uid: string): Promise<{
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
