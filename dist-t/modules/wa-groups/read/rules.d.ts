export type Direction = 'IN' | 'OUT';
export interface ProductRef {
    id: number;
    name: string;
    unit: string | null;
}
export interface RawMovement {
    direction: Direction;
    rawItem: string;
    rawQty: number;
    rawUnit: string | null;
    rawPrice?: number | null;
    vehicleNo: string | null;
    partyName: string | null;
}
export interface Movement extends RawMovement {
    rawPrice: number | null;
    productId: number | null;
    item: string;
    qty: number;
    unit: string | null;
    price: number | null;
}
export interface ItemRule {
    kind: 'ITEM';
    from: string;
    productId: number;
    productName: string;
}
export interface UnitRule {
    kind: 'UNIT';
    productId: number | null;
    item: string;
    from: string;
    factor: number;
    to: string;
}
export interface ExampleRule {
    kind: 'EXAMPLE';
    message: string;
    result: string;
}
export interface NoteRule {
    kind: 'NOTE';
    text: string;
}
export type RuleData = ItemRule | UnitRule | ExampleRule | NoteRule;
export interface Rule {
    key: string;
    text: string;
    data: RuleData;
}
export declare function applyRules(raw: RawMovement & {
    productId?: number | null;
}, rules: RuleData[], products: ProductRef[]): Movement;
export interface Edited {
    direction: Direction;
    productId: number | null;
    item: string;
    qty: number;
    unit: string | null;
    price?: number | null;
    vehicleNo?: string | null;
    partyName?: string | null;
}
export declare const describe: (list: Pick<Edited, "direction" | "item" | "qty" | "unit">[]) => string;
export declare function suggestRules(message: string | null, before: Movement[], after: (Edited & {
    was?: number;
})[]): Rule[];
