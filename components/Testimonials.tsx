"use client";

// Нүүр хуудасны доод хэсэгт урсдаг бодит хэрэглэгчийн сэтгэгдэл (Tsepu 12-19).
// Зөвхөн /asuulga-д «нүүр хуудсанд харуулахыг зөвшөөрнө» гэж чагталсан + админ «Нүүрэнд харуулах» дарсан сэтгэгдэл.
// Зохиомол жишээ сэтгэгдэл ХЭЗЭЭ Ч харуулахгүй — байхгүй бол хэсэг өөрөө нуугдана.
import { useEffect, useState } from "react";
import { segmentLabel, type Testimonial } from "@/lib/survey";
import { Icon } from "./Icon";

function Card({ t }: { t: Testimonial }) {
  const who = [t.name, t.role].filter(Boolean).join(" · ") || segmentLabel(t.segment);
  return (
    <figure className="flex w-[300px] shrink-0 flex-col justify-between rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:w-[340px]">
      <blockquote className="text-[15px] leading-relaxed text-slate-700">
        <Icon name="quote" className="mb-1 h-5 w-5 text-orange-400" />
        <p className="line-clamp-5">{t.comment}</p>
      </blockquote>
      <figcaption className="mt-3 flex items-center gap-2 text-sm">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#f7a034] to-[#e2533a] text-xs font-black text-white" aria-hidden>
          {((t.name ?? segmentLabel(t.segment)).match(/\p{L}/u)?.[0] ?? "С").toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-extrabold">{who}</span>
          {t.name && <span className="block truncate text-xs text-slate-500">{segmentLabel(t.segment)}</span>}
        </span>
      </figcaption>
    </figure>
  );
}

export default function Testimonials({ reduced }: { reduced: boolean }) {
  const [items, setItems] = useState<Testimonial[]>([]);
  useEffect(() => {
    let alive = true;
    fetch("/api/testimonials").then((r) => (r.ok ? r.json() : { items: [] })).then((b) => { if (alive) setItems(b.items ?? []); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!items.length) return null;

  // Урсгал тасрахгүйн тулд дор хаяж 6 карт болтол давтаад, хоёр дахин залгана (-50% хүртэл гүйлгэнэ)
  const base: Testimonial[] = [];
  while (base.length < Math.max(6, items.length)) base.push(...items);
  const loop = [...base, ...base];

  return (
    <section className="mt-12" aria-label="Хэрэглэгчдийн сэтгэгдэл">
      <h2 className="text-center text-lg font-extrabold">Сонорыг ашигласан хүмүүс юу гэж байна?</h2>
      {reduced ? (
        <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
          {items.map((t) => <Card key={t.id} t={t} />)}
        </div>
      ) : (
        <div className="group relative mt-4 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
          <div className="flex w-max gap-3 animate-marquee group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused]"
            style={{ "--marquee-s": `${base.length * 7}s` } as React.CSSProperties}>
            {loop.map((t, i) => <div key={i} aria-hidden={i >= base.length || undefined}><Card t={t} /></div>)}
          </div>
        </div>
      )}
    </section>
  );
}
