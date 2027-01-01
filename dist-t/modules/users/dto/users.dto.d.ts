export declare enum UserRole {
    STAFF = "STAFF",
    CUSTOMER = "CUSTOMER"
}
export declare class CreateUserDto {
    name: string;
    username?: string;
    pin: string;
    admin?: boolean;
    views?: string[];
    ledgerPartyIds?: string[];
    treasuryIds?: string[];
    role?: UserRole;
    partyId?: string;
}
export declare class UpdateUserDto {
    name?: string;
    username?: string;
    pin?: string;
    admin?: boolean;
    views?: string[];
    ledgerPartyIds?: string[];
    treasuryIds?: string[];
    role?: UserRole;
    partyId?: string;
}
