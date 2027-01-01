const SIDE = 2000;

/** Claude يستقبل نتيجة محدودة الحجم: الصورة الكبيرة تُصغّر وتبقى الكتابة مقروءة. تعذر التصغير = ترجع كما هي. */
export async function smaller(data: Buffer, mime: string, limit: number): Promise<{ data: Buffer; mime: string }> {
  if (data.length <= limit) return { data, mime };
  try {
    const { default: sharp } = await import('sharp');
    for (const [side, quality] of [[SIDE, 80], [1600, 70], [1200, 60]]) {
      const out = await sharp(data).rotate().resize(side, side, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality }).toBuffer();
      if (out.length <= limit || side === 1200) return { data: out, mime: 'image/jpeg' };
    }
  } catch { /* ملف تالف أو مكتبة غير متاحة */ }
  return { data, mime };
}
