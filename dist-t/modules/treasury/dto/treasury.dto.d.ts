import { Currency } from '@prisma/client';
export declare class TreasuryDto {
    name: string;
    currency?: Currency;
    opening?: number;
}
