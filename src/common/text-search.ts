/**
 * بحث نصي حر: أرقام وحروف وأي حاجة. بيوحّد الأرقام الهندية (٠-٩) والهمزات والتاء
 * المربوطة والألف المقصورة، ويشيل الفواصل من الأرقام (1,500 = 1500). كل كلمة في
 * البحث لازم تتلاقى في أي حقل من حقول السطر.
 */
export function normalizeSearch(s: unknown): string {
  return String(s ?? '')
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[ً-ْٰـ]/g, '') // تشكيل وتطويل
    .replace(/(\d)[,٬،](?=\d)/g, '$1')
    .replace(/٫/g, '.');
}

/** دالة مطابقة: true لو كل كلمات البحث موجودة في الحقول. البحث الفاضي بيطابق الكل. */
export function searchMatcher(search?: string) {
  const words = normalizeSearch(search).split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  return (fields: unknown[]) => {
    const hay = normalizeSearch(fields.filter((f) => f != null && f !== '').join(' | '));
    return words.every((w) => hay.includes(w));
  };
}

/** الرقم بأشكاله: 1500 و1500.5 — عشان البحث بالمبلغ يلاقيه. */
export function numberForms(n: number | null | undefined): string[] {
  if (!n) return [];
  const r = Math.round(n * 100) / 100;
  return [String(r), r.toFixed(2)];
}
