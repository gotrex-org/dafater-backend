/** رقم دولي بالأرقام فقط كما يرسله واتساب (201xxxxxxxxx). null = رقم غير صالح. */
export function normalizePhone(input?: string | null): string | null {
  const digits = (input ?? '')
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/\D/g, '');
  if (/^01\d{9}$/.test(digits)) return `2${digits}`;
  const intl = digits.replace(/^00/, '');
  if (/^201/.test(intl) && intl.length !== 12) return null;
  return /^[1-9]\d{9,14}$/.test(intl) ? intl : null;
}
