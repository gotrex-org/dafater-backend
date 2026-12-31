import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { computeStock } from './stock';

type Db = Prisma.TransactionClient;
type Line = { productId: number; qty: number; price: number };

const EPS = 1e-6;
const fmt = (n: number) => Number(n.toFixed(3)).toLocaleString('en-US');

function byProduct(lines: Line[]) {
  const m = new Map<number, { qty: number; prices: Set<number> }>();
  for (const l of lines) {
    const r = m.get(l.productId) ?? { qty: 0, prices: new Set<number>() };
    r.qty += l.qty;
    r.prices.add(Math.round(l.price * 10000) / 10000);
    m.set(l.productId, r);
  }
  return m;
}
const samePrices = (a?: Set<number>, b?: Set<number>) => !!a && !!b && a.size === b.size && [...a].every((p) => b.has(p));

/**
 * المستندات التي بُنيت على الفاتورة (مرتجع، تصفية مرحّلة، نقلة مقاول، ناولون داخلي، بضاعة
 * اتباعت) لا تتغيّر مع الفاتورة. التعديل أو الحذف الذي يجعلها غير صحيحة ممنوع برسالة توضّح
 * ما يجب تعديله أولاً. `next = null` = حذف الفاتورة.
 */
export async function assertInvoiceDependents(
  db: Db,
  inv: { id: number; kind: string; partyId: number; warehouseId: number; effective: boolean; items: Line[] },
  next: { partyId: number; warehouseId: number; effective: boolean; items: Line[] } | null,
) {
  const oldBy = byProduct(inv.items);
  const newBy = byProduct(next?.effective ? next.items : []);
  const products = await db.product.findMany({
    where: { id: { in: [...new Set([...oldBy.keys(), ...newBy.keys()])] } },
    select: { id: true, name: true, service: true },
  });
  const nameOf = (id: number | null) => products.find((p) => p.id === id)?.name ?? '';
  const errors: string[] = [];

  // ── المرتجعات المربوطة بالفاتورة
  const returns = await db.return.findMany({ where: { invoiceId: inv.id }, select: { no: true, partyId: true, items: { select: { productId: true, qty: true, price: true } } } });
  if (returns.length) {
    const nos = returns.map((r) => `#${r.no}`).join('، ');
    if (!next || !next.effective) {
      errors.push(`على الفاتورة مرتجع (${nos}). احذف المرتجع أولاً`);
    } else {
      if (next.partyId !== inv.partyId) errors.push(`على الفاتورة مرتجع (${nos}) باسم الطرف الحالي. لا يمكن تغيير الطرف قبل حذف المرتجع`);
      const returned = byProduct(returns.flatMap((r) => r.items));
      for (const [pid, r] of returned) {
        const n = newBy.get(pid);
        if (!n) { errors.push(`الصنف ${nameOf(pid)} عليه مرتجع (${nos}). لا يمكن حذفه من الفاتورة`); continue; }
        if (n.qty + EPS < r.qty) errors.push(`الصنف ${nameOf(pid)}: المرتجع ${fmt(r.qty)} أكبر من كمية الفاتورة الجديدة ${fmt(n.qty)}`);
        if (!samePrices(oldBy.get(pid)?.prices, n.prices)) errors.push(`الصنف ${nameOf(pid)} عليه مرتجع بالسعر القديم. عدّل سعر المرتجع (${nos}) أو احذفه أولاً`);
      }
    }
  }

  // ── أصناف مرحّلة في التصفية: الكمية والسعر ثابتين ساعة الترحيل.
  const posted = await db.partnerItem.findMany({
    where: { invoiceId: inv.id, postingId: { not: null } },
    distinct: ['partnerId', 'productId'], // الصنف ممكن يكون مرحّل على أجزاء
    select: { productId: true, partner: { select: { name: true } } },
  });
  for (const p of posted) {
    const o = oldBy.get(p.productId), n = newBy.get(p.productId);
    const changed = !next || !n || Math.abs((o?.qty ?? 0) - n.qty) > EPS || !samePrices(o?.prices, n.prices);
    if (changed) errors.push(`الصنف ${nameOf(p.productId)} مرحّل في تصفية ${p.partner.name}. احذف الترحيل أولاً ثم عدّل الفاتورة`);
  }

  if (next) {
    // ── حمولات المقاولين من الفاتورة
    const loads = await db.contractorTripLoad.findMany({ where: { invoiceId: inv.id, productId: { not: null } }, select: { productId: true, qty: true } });
    const loaded = new Map<number, number>();
    for (const l of loads) loaded.set(l.productId!, (loaded.get(l.productId!) ?? 0) + l.qty);
    for (const [pid, q] of loaded) {
      const n = newBy.get(pid)?.qty ?? 0;
      if (n + EPS < q) errors.push(`الصنف ${nameOf(pid)}: محمّل منه ${fmt(q)} في نقلات المقاولين، وكمية الفاتورة الجديدة ${fmt(n)}. عدّل النقلات أولاً`);
    }

    // ── ناولون داخلي محمّل على صنف من الفاتورة
    const freight = await db.transaction.findMany({
      where: { freightInvoiceId: inv.id, contractorLoadId: null, freightProductId: { not: null } },
      select: { freightProductId: true },
      distinct: ['freightProductId'],
    });
    for (const f of freight) {
      const n = newBy.get(f.freightProductId!);
      if (!n || n.qty <= EPS) errors.push(`الصنف ${nameOf(f.freightProductId)} عليه ناولون داخلي من صرف النقدية. احذف الحركة أو انقلها قبل حذف الصنف`);
    }
  }

  // ── فاتورة شراء بضاعتها اتصرفت: تقليل الكمية أو تغيير المخزن أو الحذف يجعل الرصيد سالباً.
  if (inv.kind === 'PURCHASE' && inv.effective) {
    for (const [pid, o] of oldBy) {
      if (products.find((p) => p.id === pid)?.service) continue;
      const stays = next?.effective && next.warehouseId === inv.warehouseId ? newBy.get(pid)?.qty ?? 0 : 0;
      const drop = o.qty - stays;
      if (drop <= EPS) continue;
      const stock = await computeStock(db, pid, inv.warehouseId);
      if (stock - drop < -EPS && stock > -EPS) {
        errors.push(`الصنف ${nameOf(pid)}: الرصيد في المخزن ${fmt(stock)} ولا يكفي لإنقاص ${fmt(drop)}، لأن جزءاً من البضاعة تم بيعه أو صرفه`);
      }
    }
  }

  if (errors.length) throw new BadRequestException(errors.join(' · '));
}

/**
 * البيع الخارجي: الصنف المرحّل في التصفية ثابت بكميته وسعر شرائه ساعة الترحيل، فتعديله
 * أو حذف العملية ممنوع حتى يُحذف الترحيل. `next = null` = حذف العملية.
 */
export async function assertDealDependents(
  db: Db,
  dealId: number,
  next: { productId: number; qty: number; buyPrice: number }[] | null,
) {
  const posted = await db.partnerItem.findMany({
    where: { dealId, postingId: { not: null } },
    distinct: ['partnerId', 'productId'],
    select: { productId: true, product: { select: { name: true } }, partner: { select: { name: true } } },
  });
  if (!posted.length) return;
  const old = await db.dealItem.findMany({ where: { dealId }, select: { productId: true, qty: true, buyPrice: true } });
  const sum = (rows: { productId: number; qty: number; buyPrice: number }[], pid: number) => {
    const r = rows.filter((x) => x.productId === pid);
    return { qty: r.reduce((s, x) => s + x.qty, 0), value: r.reduce((s, x) => s + x.qty * x.buyPrice, 0) };
  };
  const errors: string[] = [];
  for (const p of posted) {
    const o = sum(old, p.productId);
    const n = next ? sum(next, p.productId) : null;
    if (!n || Math.abs(o.qty - n.qty) > EPS || Math.abs(o.value - n.value) > 0.01) {
      errors.push(`الصنف ${p.product.name} مرحّل في تصفية ${p.partner.name}. احذف الترحيل أولاً`);
    }
  }
  if (errors.length) throw new BadRequestException(errors.join(' · '));
}
