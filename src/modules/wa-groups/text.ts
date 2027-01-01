import { normName } from '../push/resolve-watchers';

/** للمقارنة بين الأسماء والوحدات فقط، ولا يُعرض. */
export const norm = (s: string | null | undefined) => normName(s ?? '').toLowerCase();

/** أرقام عربية وفارسية إلى إنجليزية: يبقى النص كما هو غير ذلك. */
export const latinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));

/** رقم موبايل بالصيغة الدولية بدون +. الرقم المصري يُكتب بأي شكل. null = غير صحيح. */
export function intlPhone(s: string): string | null {
  const d = latinDigits(s).replace(/\D/g, '').replace(/^00/, '').replace(/^(?:20)?0?(1[0125]\d{8})$/, '20$1');
  return /^[1-9]\d{9,14}$/.test(d) ? d : null;
}

export const round3 = (n: number) => Math.round(n * 1000) / 1000;
