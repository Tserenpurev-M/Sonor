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

/**
 * Хэрэглэгчийн бичсэн текст → тоо.
 *  money:   «12 000», «1,000,000», «12000₮» — зай, таслал нь мянгатын тусгаарлагч.
 *  percent: «3,5» = 3.5 (Монголд таслалыг аравтын бутархайд хэрэглэдэг), «3%» = 3.
 * Хоосон бол { value: null, error: null } — алдаа биш, бөглөөгүй л байна.
 */
export function parseInput(raw: string, kind: "money" | "percent"): { value: number | null; error: string | null } {
  let s = raw.trim().replace(/[₮%\s]/g, "").replace(/төгрөг|төг/gi, "");
  if (!s) return { value: null, error: null };
  if (kind === "money") s = s.replace(/[,']/g, "");
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { value: null, error: "Зөвхөн тоо оруулна уу (жишээ нь 12000)." };
  const v = Number(s);
  if (v <= 0) return { value: null, error: "0-ээс их тоо оруулна уу." };
  if (kind === "percent" && v > 100) return { value: null, error: "100 хүнээс 100-аас олон хүн худалдан авах боломжгүй." };
  return { value: v, error: null };
}
