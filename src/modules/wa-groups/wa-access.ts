/**
 * من يربط رقم واتساب ويختار الجروبات غير المالك (قرار المالك 2027-01-01). الاسم المعروض كاملاً،
 * ومعه صلاحية «واتساب (الوارد والجروبات)».
 */
const LINKERS = ['مازن عامر'];

export const linksWa = (u: { name: string; isPrimary?: boolean; role?: string; views?: string[] }) =>
  u.role !== 'CUSTOMER' && (!!u.isPrimary || (!!u.views?.includes('whatsapp') && LINKERS.includes(u.name.replace(/\s+/g, ' ').trim())));
