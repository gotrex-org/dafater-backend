export type DeleteMode = 'strict' | 'cascade' | 'archive';
export declare function parseDeleteMode(cascade?: string, archive?: string): DeleteMode;
export declare function deleteConflict(what: string, related: number, canCascade: boolean): {
    message: string;
    related: number;
    canCascade: boolean;
    canArchive: boolean;
};
