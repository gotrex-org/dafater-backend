import { PartyRole, PartyType, Currency } from '@prisma/client';
export declare class CreatePartyDto {
    name: string;
    role: PartyRole;
    type?: PartyType;
    currency?: Currency;
    phone?: string;
    opening?: number;
    hidden?: boolean;
}
export declare class UpdatePartyDto {
    name?: string;
    role?: PartyRole;
    type?: PartyType;
    currency?: Currency;
    phone?: string;
    opening?: number;
    hidden?: boolean;
}
export declare class LinkPartyDto {
    linkedPartyUid: string;
}
