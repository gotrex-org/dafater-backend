import { Prisma, PrismaClient } from '@prisma/client';

/**
 * قرار المالك (2026-12-31): الفاتورة (أو البيع الخارجي) تتربط مرة واحدة — كشف عربية واحد ورحلته.
 * القاعدة هنا للشاشات كلها: الربط من كشف العربية، ومن كشف السائق، والقوائم اللي بنختار منها.
 * الروابط القديمة المكررة ما بتتلمسش، والمنع عند ربط جديد بس.
 */
type Db = PrismaClient | Prisma.TransactionClient;
export type DocRef = { invoiceId?: number | null; dealId?: number | null };

/** الكشوف والرحلة الماسكين المستند — نفس الشكل من الفاتورة ومن البيع الخارجي. */
export const HOLDERS = {
  manifests: { select: { id: true, no: true, vehicleSource: true, _count: { select: { driverTrips: true } } }, orderBy: { id: 'asc' } },
  driverTrip: { select: { id: true, driverName: true, manifestId: true, manifest: { select: { no: true } } } },
} as const;

export type Holders = {
  manifests: { id: number; no: string; vehicleSource: string; _count: { driverTrips: number } }[];
  driverTrip: { id: number; driverName: string; manifestId: number | null; manifest: { no: string } | null } | null;
};

const byManifest = (no: string) => `كشف العربية رقم ${no}`;
const byTrip = (name: string) => `رحلة السائق ${name}`;

/** مين ماسك المستند غير الكشف ده؟ null = متاح. رحلة من غير كشف مش مانع لكشف من غير رحلة: بيتربطوا ببعض. */
export function takenForManifest(h: Holders, me: { id: number | null; ours: boolean; hasTrip: boolean }): string | null {
  const other = h.manifests.find((m) => m.id !== me.id);
  if (other) return byManifest(other.no);
  const t = h.driverTrip;
  if (!t || (me.id != null && t.manifestId === me.id)) return null;
  if (t.manifest) return byManifest(t.manifest.no);
  return me.ours && !me.hasTrip ? null : byTrip(t.driverName);
}

/** نفس السؤال من ناحية رحلة السائق. كشف من غير رحلة مش مانع لرحلة من غير كشف. */
export function takenForTrip(h: Holders, me: { id: number; manifestId: number | null }): string | null {
  if (h.driverTrip && h.driverTrip.id !== me.id) return byTrip(h.driverTrip.driverName);
  const other = h.manifests.find((m) => m.id !== me.manifestId);
  if (!other) return null;
  const canPair = me.manifestId == null && h.manifests.length === 1 && other.vehicleSource === 'OURS' && !other._count.driverTrips;
  return canPair ? null : byManifest(other.no);
}

export async function docHolders(db: Db, doc: DocRef): Promise<Holders | null> {
  if (doc.invoiceId != null) return db.invoice.findUnique({ where: { id: doc.invoiceId }, select: HOLDERS });
  if (doc.dealId != null) return db.deal.findUnique({ where: { id: doc.dealId }, select: HOLDERS });
  return null;
}

export const sameDoc = (a: DocRef, b: DocRef) => (a.invoiceId ?? null) === (b.invoiceId ?? null) && (a.dealId ?? null) === (b.dealId ?? null);
export const hasDoc = (d: DocRef) => d.invoiceId != null || d.dealId != null;
