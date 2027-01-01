import { normName } from '../push/resolve-watchers';

/** للمقارنة بين الأسماء والوحدات فقط، ولا يُعرض. */
export const norm = (s: string | null | undefined) => normName(s ?? '').toLowerCase();

/** أرقام عربية وفارسية إلى إنجليزية: يبقى النص كما هو غير ذلك. */
export const latinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

export const round3 = (n: number) => Math.round(n * 1000) / 1000;
