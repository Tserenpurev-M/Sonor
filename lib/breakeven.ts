// ШААРДЛАГАТАЙ ХҮНИЙ УРСГАЛ — багийн хүснэгтийн «Тооцоолол» хуудаснаас.
//   гүйлгээ = ⌈зорилтот өдрийн борлуулалт ÷ дундаж худалдан авалт⌉
//   урсгал  = ⌈гүйлгээ ÷ хөрвөлт⌉
// Хүснэгт INT(B/A)+1 ашигласан нь яг хуваагдах үед 1-ээр илүү гаргадаг байсан — энд ⌈⌉.
// Бүх оролт хэрэглэгчийн ТААМАГ. Бодит урсгалыг газар дээр тоолж шалгана.

export interface BreakEvenInput {
  ticket: number;        // нэг худалдан авалтын дундаж ₮
  targetDaily: number;   // өдрийн зорилтот борлуулалт ₮
  conversionPct: number; // хажуугаар өнгөрсөн 100 хүнээс хэд нь худалдан авах (0–100]
}

export interface BreakEvenResult {
  transactions: number;  // өдөрт хэрэгтэй худалдан авалт
  footTraffic: number;   // өдөрт хажуугаар өнгөрөх хэрэгтэй хүн
  daily: number;         // тэр тооны гүйлгээгээр гарах өдрийн борлуулалт ₮
  monthly: number;       // 30 хоног ₮
}

const ok = (n: number) => Number.isFinite(n) && n > 0;

export function breakEven({ ticket, targetDaily, conversionPct }: BreakEvenInput): BreakEvenResult | null {
  if (!ok(ticket) || !ok(targetDaily) || !ok(conversionPct) || conversionPct > 100) return null;
  const transactions = Math.ceil(targetDaily / ticket);
  // хөвөгч таслалын алдаанаас (84 / 0.03 = 2800.0000000000005) хамгаалж бүхэл тоогоор бодно
  const footTraffic = Math.ceil((transactions * 100) / conversionPct - 1e-9);
  const daily = transactions * ticket;
  return { transactions, footTraffic, daily, monthly: 30 * daily };
}
