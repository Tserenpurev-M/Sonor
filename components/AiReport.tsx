"use client";

import type { Criteria } from "@/lib/scoring";

// Дараагийн алхамд /api/report-той холбогдоно
export default function AiReport(_: { khorooId: string; criteria: Criteria }) {
  return <div className="mt-5 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">AI тайлан — дараагийн алхамд.</div>;
}
