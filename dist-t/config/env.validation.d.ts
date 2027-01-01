export interface AppEnv {
    JWT_SECRET: string;
    JWT_EXPIRES_IN: string;
    JWT_ISSUER: string;
    JWT_AUDIENCE: string;
}
export declare function validateEnv(config: Record<string, unknown>): AppEnv;
