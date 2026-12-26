import { BadRequestException } from '@nestjs/common';

type Cur = string | null | undefined;

// الدولار لا يُعامل معاملة الجنيه: حساب بالدولار لا يتحرك بنفس الرقم مع خزنة بالجنيه.
// التحويل بين العملتين يتم عن طريق الوكيل (دورة الدولار — common/usd-fifo.ts).
export function assertCashCurrency(partyCurrency: Cur, treasuryCurrency: Cur, hasRate = false) {
  const party = partyCurrency ?? 'EGP';
  const treasury = treasuryCurrency ?? 'EGP';
  if (party === treasury) return;
  if (party === 'USD') {
    throw new BadRequestException('لا يمكن تسجيل مبلغ بالدولار في خزنة بالجنيه. الدفع لمورد الدولار يتم عن طريق الوكيل، أو من خزنة بالدولار');
  }
  if (!hasRate) {
    throw new BadRequestException('لا يمكن تسجيل مبلغ بالجنيه في خزنة بالدولار بدون سعر الدولار');
  }
}

// أي نقدية تخرج من خزنة أو تدخلها لازم يكون لها خزنة محددة، وإلا المبلغ يتسجل من غير ما يتحرك في أي خزنة.
export function assertCashTreasury(amount: number | null | undefined, treasury: unknown, message = 'حددت مبلغاً نقدياً. اختر الخزنة التي يخرج منها المبلغ أو يدخل إليها') {
  if ((amount || 0) > 0 && !treasury) throw new BadRequestException(message);
}

// ناولون وشاي البنود بيتدفعوا من خزنة البند، أو من خزنة الفاتورة لو البند من غير خزنة.
export function assertLineCashTreasury(
  items: { freight: number; tea: number; freightTreasuryId: number | null; teaTreasuryId: number | null; freightContractorId?: number | null; freightPaid?: number }[],
  docTreasury: unknown,
) {
  items.forEach((it, i) => {
    // ناولون على مقاول: الخزنة للجزء المدفوع الآن بس.
    const freightCash = it.freightContractorId ? it.freightPaid ?? 0 : it.freight;
    assertCashTreasury(freightCash, it.freightTreasuryId ?? docTreasury, `الصنف رقم ${i + 1}: حددت ناولوناً. اختر الخزنة التي يخرج منها الناولون`);
    assertCashTreasury(it.tea, it.teaTreasuryId ?? docTreasury, `الصنف رقم ${i + 1}: حددت شاياً. اختر الخزنة التي يخرج منها الشاي`);
  });
}
