// POST /api/events { events: [...] } → нэргүй хэрэглээний үйлдэл (/admin статистик). lib/analytics.ts
// Хариуг шууд өгч, хадгалалтыг after()-д хийнэ — алдаа гарсан ч хэрэглэгчид нөлөөлөхгүй.
import { after } from "next/server";
import { clientKey } from "@/lib/rateLimit";
import { createEventLimiter, handleEvents } from "@/lib/eventsService";
import { eventStoreFromEnv } from "@/lib/server/eventStore";

const limiter = createEventLimiter();
const store = eventStoreFromEnv();

export async function POST(req: Request) {
  const raw = await req.json().catch(() => null);
  const { result, rows } = await handleEvents(raw, {
    ip: clientKey(req.headers), ua: req.headers.get("user-agent"), ownHost: new URL(req.url).hostname, store, limiter,
  });
  if (rows.length && store) after(() => store.insert(rows).catch((e) => console.error("site_events insert failed", e instanceof Error ? e.message : e)));
  return Response.json(result.body, { status: result.status, headers: { "cache-control": "no-store", ...result.headers } });
}
