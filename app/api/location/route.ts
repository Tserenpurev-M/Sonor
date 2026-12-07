// GET /api/location?lat=..&lng=..&radius=500|1000|2000&khoroo=<id>&business=<id>
//   → LocationAnalysis (хүн ам/өрх, хороо тодорхойлолт, радиус доторх POI). Оноо, эрэмбэ байхгүй.
import { analyzeLocation, isRadius, validCoord } from "@/lib/analysis";
import { getContext } from "@/lib/server/context";
import { clientKey, createRateLimiter } from "@/lib/rateLimit";

// Газрын зураг дээр дарах бүрт дуудагдана — хэвийн хэрэглээнд хүрэхгүй, зөвхөн автомат урсгалыг хаана.
const limiter = createRateLimiter({ max: 120, windowMs: 60_000 });

export async function GET(req: Request) {
  const rl = limiter.check(clientKey(req.headers));
  if (!rl.ok) {
    return Response.json({ error: `Хэт олон хүсэлт ирлээ. ${rl.retryAfterSec} секундын дараа дахин оролдоно уу.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });
  }
  const u = new URL(req.url).searchParams;
  const lat = Number(u.get("lat")), lng = Number(u.get("lng")), radius = Number(u.get("radius") ?? 1000);
  if (!validCoord(lat, lng)) return Response.json({ error: "Координат буруу эсвэл Улаанбаатарын хүрээнээс гадуур" }, { status: 400 });
  if (!isRadius(radius)) return Response.json({ error: "Радиус 500, 1000, 2000 м-ийн аль нэг байна" }, { status: 400 });
  const ctx = getContext();
  const khorooId = u.get("khoroo");
  if (khorooId && !ctx.khorooById.has(khorooId)) return Response.json({ error: "Хороо олдсонгүй" }, { status: 404 });
  return Response.json(analyzeLocation(ctx, { lat, lng, khorooId }, radius, u.get("business")));
}
