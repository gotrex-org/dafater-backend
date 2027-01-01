export interface PageMeta {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
}
export interface Paginated<T> {
    data: T[];
    meta: PageMeta;
}
export interface PageQuery {
    page?: number;
    pageSize?: number;
    all?: string;
}
export declare function pageParams(q: PageQuery): {
    all: boolean;
    page: number;
    pageSize: number;
    skip: number;
    take: number;
};
export declare function buildPage<T>(data: T[], total: number, page: number, pageSize: number): Paginated<T>;
export declare function paginate<T>(model: {
    findMany: (args: any) => Promise<T[]>;
    count: (args: any) => Promise<number>;
}, q: PageQuery, args?: any): Promise<Paginated<T>>;
export declare function paginateSearch<T>(model: {
    findMany: (args: any) => Promise<T[]>;
    count: (args: any) => Promise<number>;
}, q: PageQuery & {
    search?: string;
}, args: any, select: any, fields: (row: any) => unknown[]): Promise<Paginated<T>>;
