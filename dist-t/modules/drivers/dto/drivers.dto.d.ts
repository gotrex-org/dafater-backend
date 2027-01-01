export declare class CreateDriverAdvanceDto {
    driverName: string;
    date: string;
    amount: number;
    treasuryId: string;
    note?: string;
}
export declare class CreateDriverDto {
    name: string;
    nationalId?: string;
    phone?: string;
    phone2?: string;
    vehicleNo?: string;
    vehicleLabel?: string;
    trailerNo?: string;
    note?: string;
}
export declare class UpdateDriverDto {
    name?: string;
    nationalId?: string;
    phone?: string;
    phone2?: string;
    vehicleNo?: string;
    vehicleLabel?: string;
    trailerNo?: string;
    note?: string;
}
