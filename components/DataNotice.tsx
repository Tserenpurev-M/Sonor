import type { KhorooData } from "@/lib/types";

/** Бүх хороонд дутуу байгаа өгөгдлийг нэг дор, тод харуулна (хороо бүр дээр давтахгүй). */
export default function DataNotice({ meta }: { meta: KhorooData["meta"] }) {
  const s = meta.sources;
  const gaps: string[] = [];
  if (!s.population) gaps.push("хүн ам (1212.mn)");
  if (!s.rent || (Array.isArray(s.rent) && s.rent.length === 0)) gaps.push("түрээсийн зар");
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 bg-amber-50 px-3 md:px-5 py-2 text-xs text-amber-900 border-b border-amber-200">
      {gaps.length > 0 && (
        <span>
          <b>Өгөгдөл дутуу:</b> {gaps.join(", ")} одоогоор аль ч хороонд алга. Оноог бусад үзүүлэлтээр,
          жинг нь хувааж тооцсон.
        </span>
      )}
      <span><b>Хүний урсгал:</b> {String(s.foot_traffic)}</span>
      <span className="text-amber-700">Хил: {String(s.boundaries)} · POI: OSM · шинэчилсэн {meta.built}</span>
    </div>
  );
}
