export declare function redirectAllowed(uri: unknown): uri is string;
export declare const sha256: (v: string) => string;
export declare const secret: () => string;
export declare function pkceMatches(verifier: unknown, challenge: string): boolean;
export interface NamedUser {
    id: number;
    name: string;
    role: string;
}
export declare function mcpAllowed(userId: number, users: NamedUser[], list?: string[]): boolean;
