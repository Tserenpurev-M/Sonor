"use client";

// «Оноо хэрхэн бодогддог вэ?» — статистикийн шалгалтыг ил тод (pipeline/model.py):
// Spearman корреляц (Class #6), K-means хорооны төрөл (Class #8), logistic regression + дүүргээр хуваасан CV, confusion matrix (Class #9).
// 2026-12-10-оос бүх үзүүлэлт хорооны гол цэгээс 1 км тойрогт.
import { useEffect, useRef } from "react";
import { FIT_LABEL, MIN_AUC, WEIGHT_LABEL, ZONE_HELP, ZONE_LABEL, type FitKey, type ModelSummary, type Weight, type Zone } from "@/lib/fit";
import { num } from "@/lib/format";
import { PART_COLOR, ZoneTag } from "./fit-ui";

export type ZoneStats = Record<Zone, { n: number; median_people_1km: number; median_commerce_1km: number; median_area_km2: number }>;

const FEATURE_LABEL: Record<string, string> = {
  households_khoroo: "Хорооны нийт өрх (ҮСХ)",
  area_km2: "Хорооны талбай",
  people_1km: "1 км дотор амьдардаг хүн",
  bus_1km: "1 км доторх автобусны буудал",
  anchors_1km: "1 км доторх сургууль, эмнэлэг, үзвэр",
  other_commerce_1km: "1 км доторх бусад худалдаа, үйлчилгээ",
};
const pct = (x: number) => `${Math.round(x * 100)}%`;

export default function MethodDialog({ open, onClose, model, zones, business, weights, keys }: {
  open: boolean; onClose: () => void; model: ModelSummary | null; zones: ZoneStats | null;
  business: string | null; weights: Record<FitKey, Weight>; keys: FitKey[];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  const biz = business ?? "Энэ бизнес";
  const corr = model ? Object.entries(model.spearman_with_count).sort((a, b) => b[1] - a[1]) : [];
  const W = keys.reduce((s, k) => s + weights[k], 0);
  const c = model?.confusion;
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto bg-white w-[min(96vw,760px)] max-h-[88vh] rounded-3xl p-0 shadow-2xl backdrop:bg-slate-900/50 dark:backdrop:bg-black/60">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
        <div>
          <h2 className="text-lg font-black">Оноо хэрхэн бодогддог вэ?</h2>
          <p className="text-xs text-slate-500">{biz} · 204 хороо · статистикаар шалгасан</p>
        </div>
        <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full bg-slate-100 font-bold hover:bg-slate-200" aria-label="Хаах">✕</button>
      </div>

      <div className="space-y-6 p-5 text-sm leading-relaxed">
        <section className="rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
          <h3 className="font-black">Товчхондоо</h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-slate-800">
            <li>Хороо бүрийн хүн олонтой хэсгээс 1 км тойрогт хэдэн хүн амьдардаг, хэдэн дэлгүүр, кафе, автобусны буудал байгааг тоолно.</li>
            <li>Үзүүлэлт бүрээр 204 хороог хооронд нь харьцуулж, 0–100 болгоно.</li>
            <li>Таны «Юу чухал вэ?» сонголтоор жигнэж нийт оноо гаргана. Ашиг, борлуулалтыг таамагладаггүй.</li>
          </ol>
          <p className="mt-2 text-xs text-slate-600">Доорх нь статистикийн дэлгэрэнгүй (сургалтын арга зүй, шалгалт).</p>
        </section>
        <section className="rounded-2xl bg-sky-50 p-4 ring-1 ring-sky-200">
          <h3 className="font-black">Хороо бүрийг хаанаас нь хэмждэг вэ?</h3>
          <p className="mt-1 text-slate-700">
            Хорооны хил доторх тоог биш, хорооны <b>хүн хамгийн олон амьдардаг хэсгээс 1 км тойргийг</b> хэмжинэ (WorldPop 2025-аар
            хорооны оршин суугчдын дундаж байршил). Хотын төвийн хороо 0.2 км² орчим жижиг тул хил дотор нь кофе шоп
            бараг тоологддоггүй байсан; 1 км тойрог бүх хороонд ижил хэмжээтэй тул шударга харьцуулна. Жагсаалтаас сонгоход
            «Ойр орчим» хэсэг яг тэр цэгээс 1 км-ийг харуулна.
          </p>
        </section>

        <section>
          <h3 className="font-black">1. Оноо = таны чухалчилсан үзүүлэлтүүдийн дундаж</h3>
          <p className="mt-1 text-slate-600">
            Үзүүлэлт бүрийг 204 хороотой харьцуулж 0–100 болгоно («хороодын хэдэн хувиас илүү вэ»). Дараа нь
            «Юу чухал вэ?» дээр сонгосон жингээр дундажлана.
          </p>
          <p className="mt-1 text-slate-600">
            <b>Худалдан авах чадвар:</b> хорооны 1 км тойрогт гэр хорооллын байшин барилгын талбайн хэдэн хувийг эзэлж байгааг OpenStreetMap-аас
            тооцно. «Өндөр» бол гэр хорооллын байшин цөөн (орон сууц, оффис давамгай) хороолол их оноо авна, «Бага» бол эсрэгээр —
            олон нийтийн хороолол илүү. «Дунд» нь худалдан авах чадварыг бага жинтэй харгалзана. Энэ нь орлогын шууд хэмжүүр биш.
          </p>
          <ul className="mt-2 space-y-1">
            {keys.filter((k) => weights[k] > 0).map((k) => (
              <li key={k} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PART_COLOR[k] }} />
                <span className="flex-1">{FIT_LABEL[k]}</span>
                <span className="text-xs text-slate-500">{WEIGHT_LABEL[weights[k]]}</span>
                <span className="w-12 text-right font-bold tabular-nums">{W ? Math.round((weights[k] / W) * 100) : 0}%</span>
              </li>
            ))}
          </ul>
        </section>

        {model && (
          <section>
            <h3 className="font-black">2. Аль үзүүлэлт үнэхээр хамааралтай вэ? (Spearman корреляц)</h3>
            <p className="mt-1 text-slate-600">
              Гол цэгээс 1 км дотор бүртгэлтэй ижил төрлийн газрын тоотой хэр уялдаатайг шалгав (1 = бүрэн, 0 = хамааралгүй).
              Хорооны нийт өрхийн тоо бараг хамааралгүй гарсан: 800 км² талбайтай сийрэг хороо олон өрхтэй ч хүмүүс
              өргөн газарт тархсан байдаг. Тиймээс 1 км дотор амьдардаг хүнийг ашиглана.
            </p>
            <div className="mt-2 space-y-1.5">
              {corr.map(([k, r]) => (
                <div key={k} className="grid grid-cols-[1fr_120px_44px] items-center gap-2">
                  <span className={k === "households_khoroo" || k === "area_km2" ? "text-slate-500" : ""}>{FEATURE_LABEL[k] ?? k}</span>
                  <span className="relative h-2.5 rounded-full bg-slate-100">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-slate-300" />
                    <span className="absolute inset-y-0 rounded-full"
                      style={r >= 0 ? { left: "50%", width: `${r * 50}%`, background: "#0891b2" } : { right: "50%", width: `${-r * 50}%`, background: "#f97316" }} />
                  </span>
                  <span className="text-right font-bold tabular-nums">{r.toFixed(2)}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">Корреляц ≠ учир шалтгаан: эдгээр нь «хаана байдаг»-ийг харуулна, «хаана ашигтай»-г биш.</p>
          </section>
        )}

        {zones && (
          <section>
            <h3 className="font-black">3. Хорооны 4 төрөл (K-means бүлэглэл)</h3>
            <p className="mt-1 text-slate-600">
              204 хороог гол цэгээс 1 км доторх хүн, худалдаа, буудал, сургууль/эмнэлгээр нь 4 бүлэгт автоматаар хуваав.
              Жагсаалт дээрх шошго эндээс ирнэ. Бүлэг нь газрын байршил биш, шинж чанар — жишээ нь «Нягт»
              бүлэгт хотын төвөөс гадна Баянзүрх, Сонгинохайрхны нягт хороод ч орно.
            </p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-left text-slate-500">
                  <tr><th className="py-1">Төрөл</th><th className="text-right">Хороо</th><th className="text-right">1 км дотор хүн</th><th className="text-right">1 км дотор худалдаа</th><th className="text-right">Хорооны талбай, км²</th></tr>
                </thead>
                <tbody>
                  {(Object.keys(ZONE_LABEL) as Zone[]).map((z) => zones[z] && (
                    <tr key={z} className="border-t border-slate-100" title={ZONE_HELP[z]}>
                      <td className="py-1.5"><ZoneTag zone={z} /></td>
                      <td className="text-right tabular-nums">{zones[z].n}</td>
                      <td className="text-right tabular-nums">{num(zones[z].median_people_1km)}</td>
                      <td className="text-right tabular-nums">{zones[z].median_commerce_1km}</td>
                      <td className="text-right tabular-nums">{zones[z].median_area_km2}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[11px] text-slate-500">Медиан утга. Шошгыг бүлгийн дундаж шинжээр өгсөн — бүлэг доторх хороо бүр яг ийм биш байж болно.</p>
            </div>
          </section>
        )}

        {model && c && (
          <section>
            <h3 className="font-black">4. «Ижил бизнес байдаг газартай төстэй» — загвар хэр найдвартай вэ?</h3>
            <p className="mt-1 text-slate-600">
              Logistic regression: гол цэгээс 1 км дотор ижил төрлийн газар {model.threshold > 1 ? `${model.threshold} ба түүнээс олон` : ""} бүртгэлтэй эсэхийг
              1 км доторх хүн, буудал, сургууль/эмнэлэг, бусад худалдаагаар таамаглана. Шалгахдаа нэг <b>дүүргийг бүхэлд нь</b> нууж,
              бусад {model.folds - 1} дүүргээр сургаад таамагласан ({model.folds} удаа). Хөрш хороодын тойрог давхцдаг тул
              санамсаргүй хуваавал үр дүн хэт сайн гарна (харьцуулбал: {model.auc_random.toFixed(2)}).
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Stat label="AUC" value={model.auc.toFixed(2)} note="0.5 = санамсаргүй, 1 = төгс" good={model.usable} />
              <Stat label="Нарийвчлал" value={pct(model.accuracy)} note={`Үргэлж «олонх» гэж хэлэх: ${pct(model.baseline_accuracy)}`} good={model.accuracy > model.baseline_accuracy} />
              <Stat label="Эерэг хороо" value={`${model.positives}/${model.n}`} note="1 км дотор энэ бизнес олонтой хороо" />
            </div>
            <div className="mt-3 inline-grid grid-cols-[auto_auto_auto] gap-px overflow-hidden rounded-xl bg-slate-200 text-center text-xs">
              <span className="bg-white p-2" />
              <span className="bg-slate-50 p-2 font-bold">Загвар: байна</span>
              <span className="bg-slate-50 p-2 font-bold">Загвар: байхгүй</span>
              <span className="bg-slate-50 p-2 text-left font-bold">Бодит: байгаа</span>
              <span className="bg-emerald-50 p-2 font-black tabular-nums">{c.tp}</span>
              <span className="bg-red-50 p-2 tabular-nums">{c.fn}</span>
              <span className="bg-slate-50 p-2 text-left font-bold">Бодит: байхгүй</span>
              <span className="bg-red-50 p-2 tabular-nums">{c.fp}</span>
              <span className="bg-emerald-50 p-2 font-black tabular-nums">{c.tn}</span>
            </div>
            <p className={`mt-3 rounded-xl p-3 text-xs ${model.usable ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
              {model.usable
                ? `AUC ${model.auc.toFixed(2)} ≥ ${MIN_AUC} тул оноонд ашиглана. Газар бүрийн магадлалын тогтвортой байдлыг bootstrap (300 дахин) 90% интервалаар шалгасан. Энгийн хэрэглэгчийг төөрөгдүүлэхгүйн тулд интервалыг дэлгэрэнгүйд харуулдаггүй.`
                : `AUC ${model.auc.toFixed(2)} < ${MIN_AUC}: загвар санамсаргүй таамаглалаас хангалттай илүү биш тул энэ бизнест оноонд ОРУУЛААГҮЙ.`}
            </p>
          </section>
        )}

        <section className="rounded-2xl bg-slate-50 p-4 text-xs text-slate-600 ring-1 ring-slate-200">
          <h3 className="mb-1 text-sm font-black text-slate-800">Хязгаарлалт</h3>
          <ul className="list-disc space-y-1 pl-4">
            <li>OpenStreetMap-д бүх бизнес бүртгэгдээгүй, ялангуяа хотын захад. «0 бүртгэлтэй» нь «0 байгаа» гэсэн үг биш.</li>
            <li>Загвар бизнес <b>хаана байдгийг</b> сурна — ашиг, борлуулалтыг биш. Бизнесүүд бөөгнөрдөг тул «төстэй» оноо өндөр гарах нь өрсөлдөгч олон гэсэн үг байж болно. Шинэ бизнесийн амжилтыг баталгаажуулахгүй.</li>
            <li>1 км доторх хүн ам нь WorldPop-ын тооцоолсон ойролцоо тоо (тооллого биш).</li>
            <li>Хорооны хил албан бус. Хүний урсгал, орлого, түрээсийн үнийн өгөгдөл одоогоор ороогүй.</li>
          </ul>
        </section>
      </div>
    </dialog>
  );
}

function Stat({ label, value, note, good }: { label: string; value: string; note: string; good?: boolean }) {
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`text-2xl font-black tabular-nums ${good === false ? "text-amber-600" : good ? "text-emerald-700" : ""}`}>{value}</div>
      <div className="text-[11px] text-slate-500">{note}</div>
    </div>
  );
}
