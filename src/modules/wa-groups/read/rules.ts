import { norm, round3 } from '../text';

export type Direction = 'IN' | 'OUT';
export interface ProductRef { id: number; name: string; unit: string | null }
export interface RawMovement { direction: Direction; rawItem: string; rawQty: number; rawUnit: string | null; rawPrice?: number | null; vehicleNo: string | null; partyName: string | null }
export interface Movement extends RawMovement { rawPrice: number | null; productId: number | null; item: string; qty: number; unit: string | null; price: number | null }

export interface ItemRule { kind: 'ITEM'; from: string; productId: number; productName: string }
export interface UnitRule { kind: 'UNIT'; productId: number | null; item: string; from: string; factor: number; to: string }
export interface ExampleRule { kind: 'EXAMPLE'; message: string; result: string }
export interface NoteRule { kind: 'NOTE'; text: string }
export type RuleData = ItemRule | UnitRule | ExampleRule | NoteRule;
export interface Rule { key: string; text: string; data: RuleData }

const DIR: Record<Direction, string> = { IN: 'نزل', OUT: 'اترفع' };
const num = (n: number) => String(round3(n));

/** يطبق ما تعلمه الـ agent على المكتوب في الرسالة. نفس المدخلات تعطي نفس النتيجة دائماً. */
export function applyRules(raw: RawMovement & { productId?: number | null }, rules: RuleData[], products: ProductRef[]): Movement {
  const learned = rules.find((r): r is ItemRule => r.kind === 'ITEM' && norm(r.from) === norm(raw.rawItem));
  const byId = (id?: number | null) => products.find((p) => p.id === id);
  const same = products.filter((p) => norm(p.name) === norm(raw.rawItem));
  const product = byId(learned?.productId) ?? (same.length === 1 ? same[0] : byId(raw.productId));
  const units = rules.filter((r): r is UnitRule => r.kind === 'UNIT' && !!raw.rawUnit && norm(r.from) === norm(raw.rawUnit));
  // وحدة هذا الصنف أولاً، فبلتة الزيت غير بلتة الأرز
  const unit = units.find((r) => (r.productId ? r.productId === product?.id : norm(r.item) === norm(raw.rawItem)));
  const rawPrice = raw.rawPrice ?? null;
  return {
    direction: raw.direction, rawItem: raw.rawItem, rawQty: raw.rawQty, rawUnit: raw.rawUnit, rawPrice, vehicleNo: raw.vehicleNo, partyName: raw.partyName,
    productId: product?.id ?? null,
    item: product?.name ?? raw.rawItem,
    qty: round3(unit ? raw.rawQty * unit.factor : raw.rawQty),
    unit: unit ? unit.to : raw.rawUnit ?? product?.unit ?? null,
    price: rawPrice !== null && unit ? Math.round((rawPrice / unit.factor) * 10_000) / 10_000 : rawPrice, // القيمة نفسها بالوحدة الجديدة
  };
}

export interface Edited { direction: Direction; productId: number | null; item: string; qty: number; unit: string | null; price?: number | null; vehicleNo?: string | null; partyName?: string | null }

export const describe = (list: Pick<Edited, 'direction' | 'item' | 'qty' | 'unit'>[]) =>
  list.length ? list.map((m) => `${DIR[m.direction]} ${num(m.qty)} ${m.unit ? `${m.unit} ` : ''}${m.item}`).join('، ') : 'ليست بضاعة';

/** ما يمكن أن يتعلمه من تصحيح المستخدم. يُعرض عليه أولاً ليختار «دائماً» أو «هذه الرسالة فقط». */
export function suggestRules(message: string | null, before: Movement[], after: (Edited & { was?: number })[]): Rule[] {
  const out = new Map<string, Rule>();
  const add = (r: Rule) => out.set(r.key, r);
  let meaning = before.length !== after.length; // تغيّر معنى الرسالة نفسها، لا اسم أو وحدة فقط
  for (const a of after) {
    const b = a.was === undefined ? undefined : before[a.was];
    if (!b) { meaning = true; continue; }
    if (a.direction !== b.direction) meaning = true;
    if (a.productId && a.productId !== b.productId && norm(b.rawItem) !== norm(a.item)) {
      add({ key: `item:${norm(b.rawItem)}`, text: `«${b.rawItem}» = ${a.item}`, data: { kind: 'ITEM', from: b.rawItem, productId: a.productId, productName: a.item } });
    }
    const converted = b.rawUnit && a.unit && norm(a.unit) !== norm(b.rawUnit);
    if (converted && b.rawQty > 0 && a.qty > 0 && (a.qty !== b.qty || norm(a.unit) !== norm(b.unit))) {
      const factor = a.qty / b.rawQty;
      // كسر غير منتظم غالباً فرق في العدد نفسه، وليس معنى الوحدة
      if (Math.abs(factor * 1000 - Math.round(factor * 1000)) < 1e-6) {
        add({
          key: `unit:${norm(b.rawUnit)}:${a.productId ?? norm(b.rawItem)}`, text: `${b.rawUnit} ${a.item} = ${num(factor)} ${a.unit}`,
          data: { kind: 'UNIT', productId: a.productId, item: b.rawItem, from: b.rawUnit!, factor: round3(factor), to: a.unit! },
        });
        continue;
      }
    }
    if (a.qty !== b.qty) meaning = true;
  }
  const text = message?.trim();
  if (meaning && text) {
    const result = describe(after);
    add({ key: `example:${norm(text).slice(0, 200)}`, text: `رسالة مثل «${text.length > 80 ? `${text.slice(0, 80)}…` : text}» = ${result}`, data: { kind: 'EXAMPLE', message: text.slice(0, 600), result } });
  }
  return [...out.values()];
}
