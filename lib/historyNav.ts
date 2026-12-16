// Утасны «буцах» товчийг апп доторх алхамтай уялдуулах түүхийн түвшин (components/Explorer.tsx).
// 0 = эхлэл, 1 = жагсаалт, 2 = газрын дэлгэрэнгүй. Апп өөрөө pushState хийсэн мөрөнд л түвшин байна.

/** Түүхийн мөрийн түвшин. Апп-ын бус мөр (hash холбоос, гаднаас ирсэн) бол null — үүнийг «эхлэл» гэж бүү ойлго (алдаа 12-16). */
export function sonorLevel(state: unknown): number | null {
  const v = (state as { sonor?: unknown } | null)?.sonor;
  return typeof v === "number" ? v : null;
}
