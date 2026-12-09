// GET /api/listings?type=office|retail|all&maxPrice=&minArea=&maxArea=&business=<id>&sort=<ListingSort>
//   → шүүлтүүрт таарах unegui.mn зарууд + зар бүрийн орчны баримт. Оноо, AI дүгнэлт байхгүй.
import { getContext, getListings } from "@/lib/server/context";
import { isFresh, isSort, listingFacts, matchesFilter, parseFilter, sortListings, uneguiSearchUrl } from "@/lib/listings";
import { LISTINGS_SOURCE } from "@/lib/sources";
import { clientKey, createRateLimiter } from "@/lib/rateLimit";

const limiter = createRateLimiter({ max: 120, windowMs: 60_000 });

export async function GET(req: Request) {
  const rl = limiter.check(clientKey(req.headers));
  if (!rl.ok) {
    return Response.json({ error: `Хэт олон хүсэлт ирлээ. ${rl.retryAfterSec} секундын дараа дахин оролдоно уу.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } });
  }
  const u = new URL(req.url).searchParams;
  const filter = parseFilter(u);
  const business = u.get("business");
  const sort = isSort(u.get("sort")) ? u.get("sort") as Parameters<typeof sortListings>[1] : "price_asc";
  const ctx = getContext();
  const all = getListings().filter((l) => isFresh(l));
  const matched = all.filter((l) => matchesFilter(l, filter)).map((l) => ({ ...l, facts: listingFacts(ctx, l, business) }));
  return Response.json({
    filter,
    sort,
    total_listings: all.length,
    listings: sortListings(matched, sort),
    city_search: uneguiSearchUrl(filter.type, null),
    source: { label: LISTINGS_SOURCE.label, verification_status: LISTINGS_SOURCE.verification_status, limitations: LISTINGS_SOURCE.limitations },
  });
}
