"use client";

import { useState } from "react";
import type { KhorooData } from "@/lib/types";

/** Бүх хороонд дутуу байгаа мэдээллийг нэг дор, энгийн хэлээр (хороо бүр дээр давтахгүй). */
export default function DataNotice({ meta }: { meta: KhorooData["meta"] }) {
  const [open, setOpen] = useState(false);
  const s = meta.sources;
  const gaps: string[] = [];
  if (!s.population) gaps.push("хүн амын тоо");
  if (!s.rent || (Array.isArray(s.rent) && s.rent.length === 0)) gaps.push("түрээсийн үнэ");

  return (
    <div className="border-b border-amber-200 bg-amber-50 px-3 md:px-5 py-2 text-xs text-amber-900">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>
          <b>⚠ Урьдчилсан дүн.</b>{" "}
          {gaps.length > 0 && <>Одоогоор ороогүй мэдээлэл: {gaps.join(", ")}. </>}
          Хүний урсгалыг газар дээр тоолоогүй, ойр орчмын буудал, оффис, дэлгүүрийн тооноос тооцсон.
        </span>
        <button onClick={() => setOpen((o) => !o)} className="font-bold underline decoration-amber-400 underline-offset-2 hover:text-amber-700">
          {open ? "Хураах" : "Дэлгэрэнгүй"}
        </button>
      </div>
      {open && (
        <ul className="mt-1.5 list-disc space-y-0.5 pl-6 text-amber-800 animate-fade-in">
          <li>Ойр орчмын газрууд (кафе, дэлгүүр, сургууль, оффис, буудал): OpenStreetMap. Жижиг дэлгүүр, кафе дутуу бүртгэгдсэн байж болно.</li>
          {s.population && <li>Хүн ам, өрхийн тоо: {String(s.population)}.</li>}
          <li>Хорооны хил: албан бус эх сурвалж (khoroo-map).</li>
          <li>Мэдээлэл шинэчилсэн огноо: {meta.built}.</li>
          <li>Шийдвэр гаргахаасаа өмнө сонгосон хороондоо очиж, хүний урсгал, түрээсийн үнийг заавал шалгаарай.</li>
        </ul>
      )}
    </div>
  );
}

