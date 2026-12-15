// ӨДРИЙН БОРЛУУЛАЛТЫН ЖИШЭЭ ТООЦООЛОЛ
//   өдрийн борлуулалт = өдөрт үйлчлүүлэх хүн × сагсны дундаж
//   сарын борлуулалт  = 30 × өдрийн борлуулалт
// Хоёр оролт хоёулаа хэрэглэгчийн ТААМАГ. Бодит үйлчлүүлэгчийг газар дээр нь ажиглаж шалгана.
// (Өмнөх «100 хүнээс хэд нь орох вэ?» хөрвөлтийн асуултыг бизнес эрхлэгчид таахад хэцүү байсан тул хассан.)

export interface SalesInput {
  customers: number; // өдөрт үйлчлүүлэх хүний тоо (бүхэл)
  basket: number;    // нэг үйлчлүүлэгчийн сагсны дундаж ₮
}

export interface SalesResult {
  daily: number;   // өдрийн нийт борлуулалт ₮
  monthly: number; // 30 хоног ₮
}

const ok = (n: number) => Number.isFinite(n) && n > 0;

export function dailySales({ customers, basket }: SalesInput): SalesResult | null {
  if (!ok(customers) || !ok(basket) || !Number.isInteger(customers)) return null;
  const daily = Math.round(customers * basket);
  return { daily, monthly: 30 * daily };
}

/**
 * Хэрэглэгчийн бичсэн текст → тоо.
 *  money:   «12 000», «1,000,000», «12000₮» — зай, таслал нь мянгатын тусгаарлагч.
 *  count:   «150», «1 200» — хүний тоо, бүхэл байх ёстой.
 *  percent: «3,5» = 3.5 (Монголд таслалыг аравтын бутархайд хэрэглэдэг), «3%» = 3.
 * Хоосон бол { value: null, error: null } — алдаа биш, бөглөөгүй л байна.
 */
export function parseInput(raw: string, kind: "money" | "percent" | "count"): { value: number | null; error: string | null } {
  let s = raw.trim().replace(/[₮%\s]/g, "").replace(/төгрөг|төг/gi, "");
  if (!s) return { value: null, error: null };
  // «12,5 хүн» — таслалын ард 3-аас цөөн орон бол аравтын бутархай, хүний тоонд хүчингүй
  if (kind === "count" && /,\d{1,2}$/.test(s)) return { value: null, error: "Хүний тоог бүхэл тоогоор оруулна уу (жишээ нь 150)." };
  if (kind === "money" || kind === "count") s = s.replace(/[,']/g, "");
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { value: null, error: "Зөвхөн тоо оруулна уу (жишээ нь 12000)." };
  const v = Number(s);
  if (v <= 0) return { value: null, error: "0-ээс их тоо оруулна уу." };
  if (kind === "count" && !Number.isInteger(v)) return { value: null, error: "Хүний тоог бүхэл тоогоор оруулна уу (жишээ нь 150)." };
  if (kind === "percent" && v > 100) return { value: null, error: "100 хүнээс 100-аас олон хүн худалдан авах боломжгүй." };
  return { value: v, error: null };
}
