"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.describe = void 0;
exports.applyRules = applyRules;
exports.suggestRules = suggestRules;
const text_1 = require("../text");
const DIR = { IN: 'نزل', OUT: 'اترفع' };
const num = (n) => String((0, text_1.round3)(n));
function applyRules(raw, rules, products) {
    const learned = rules.find((r) => r.kind === 'ITEM' && (0, text_1.norm)(r.from) === (0, text_1.norm)(raw.rawItem));
    const byId = (id) => products.find((p) => p.id === id);
    const same = products.filter((p) => (0, text_1.norm)(p.name) === (0, text_1.norm)(raw.rawItem));
    const product = byId(learned?.productId) ?? (same.length === 1 ? same[0] : byId(raw.productId));
    const units = rules.filter((r) => r.kind === 'UNIT' && !!raw.rawUnit && (0, text_1.norm)(r.from) === (0, text_1.norm)(raw.rawUnit));
    const unit = units.find((r) => (r.productId ? r.productId === product?.id : (0, text_1.norm)(r.item) === (0, text_1.norm)(raw.rawItem)));
    const rawPrice = raw.rawPrice ?? null;
    return {
        direction: raw.direction, rawItem: raw.rawItem, rawQty: raw.rawQty, rawUnit: raw.rawUnit, rawPrice, vehicleNo: raw.vehicleNo, partyName: raw.partyName,
        productId: product?.id ?? null,
        item: product?.name ?? raw.rawItem,
        qty: (0, text_1.round3)(unit ? raw.rawQty * unit.factor : raw.rawQty),
        unit: unit ? unit.to : raw.rawUnit ?? product?.unit ?? null,
        price: rawPrice !== null && unit ? Math.round((rawPrice / unit.factor) * 10_000) / 10_000 : rawPrice,
    };
}
const describe = (list) => list.length ? list.map((m) => `${DIR[m.direction]} ${num(m.qty)} ${m.unit ? `${m.unit} ` : ''}${m.item}`).join('، ') : 'ليست بضاعة';
exports.describe = describe;
function suggestRules(message, before, after) {
    const out = new Map();
    const add = (r) => out.set(r.key, r);
    let meaning = before.length !== after.length;
    for (const a of after) {
        const b = a.was === undefined ? undefined : before[a.was];
        if (!b) {
            meaning = true;
            continue;
        }
        if (a.direction !== b.direction)
            meaning = true;
        if (a.productId && a.productId !== b.productId && (0, text_1.norm)(b.rawItem) !== (0, text_1.norm)(a.item)) {
            add({ key: `item:${(0, text_1.norm)(b.rawItem)}`, text: `«${b.rawItem}» = ${a.item}`, data: { kind: 'ITEM', from: b.rawItem, productId: a.productId, productName: a.item } });
        }
        const converted = b.rawUnit && a.unit && (0, text_1.norm)(a.unit) !== (0, text_1.norm)(b.rawUnit);
        if (converted && b.rawQty > 0 && a.qty > 0 && (a.qty !== b.qty || (0, text_1.norm)(a.unit) !== (0, text_1.norm)(b.unit))) {
            const factor = a.qty / b.rawQty;
            if (Math.abs(factor * 1000 - Math.round(factor * 1000)) < 1e-6) {
                add({
                    key: `unit:${(0, text_1.norm)(b.rawUnit)}:${a.productId ?? (0, text_1.norm)(b.rawItem)}`, text: `${b.rawUnit} ${a.item} = ${num(factor)} ${a.unit}`,
                    data: { kind: 'UNIT', productId: a.productId, item: b.rawItem, from: b.rawUnit, factor: (0, text_1.round3)(factor), to: a.unit },
                });
                continue;
            }
        }
        if (a.qty !== b.qty)
            meaning = true;
    }
    const text = message?.trim();
    if (meaning && text) {
        const result = (0, exports.describe)(after);
        add({ key: `example:${(0, text_1.norm)(text).slice(0, 200)}`, text: `رسالة مثل «${text.length > 80 ? `${text.slice(0, 80)}…` : text}» = ${result}`, data: { kind: 'EXAMPLE', message: text.slice(0, 600), result } });
    }
    return [...out.values()];
}
//# sourceMappingURL=rules.js.map