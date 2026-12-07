// Ашиглалтын хязгаар (sliding window). Санах ой дотор, server instance тус бүрд тусдаа.
// Vercel-ийн олон instance-ийн хооронд хуваалцахгүй — энэ нь «хамгийн бага хамгаалалт»;
// олон instance дээр бат хязгаар хэрэгтэй бол Vercel Firewall rate-limit дүрэм эсвэл Redis нэмнэ.

export interface RateLimitResult { ok: boolean; remaining: number; retryAfterSec: number }

export interface RateLimiter {
  /** Хязгаарт багтвал нэг удаа тоолж ok=true; хэтэрсэн бол тоолохгүй ok=false. */
  check(key: string): RateLimitResult;
  /** Тоолохгүйгээр шалгана. */
  peek(key: string): RateLimitResult;
  size(): number;
}

export function createRateLimiter(opts: { max: number; windowMs: number; now?: () => number; maxKeys?: number }): RateLimiter {
  const { max, windowMs } = opts;
  const now = opts.now ?? Date.now;
  const maxKeys = opts.maxKeys ?? 10_000;
  const hits = new Map<string, number[]>();

  const live = (key: string, t: number) => {
    const arr = hits.get(key);
    if (!arr) return [];
    const cut = t - windowMs;
    let i = 0;
    while (i < arr.length && arr[i] <= cut) i++;
    if (i) arr.splice(0, i);
    if (!arr.length) hits.delete(key);
    return arr;
  };

  const result = (arr: number[], t: number): RateLimitResult => {
    const ok = arr.length < max;
    const retryAfterSec = ok ? 0 : Math.max(1, Math.ceil((arr[0] + windowMs - t) / 1000));
    return { ok, remaining: Math.max(0, max - arr.length), retryAfterSec };
  };

  const prune = (t: number) => {
    for (const k of [...hits.keys()]) live(k, t);
    // Хуучирсныг цэвэрлэсэн ч их байвал хамгийн эртний түлхүүрүүдийг хаяна (санах ой хязгаартай)
    while (hits.size >= maxKeys) hits.delete(hits.keys().next().value as string);
  };

  return {
    check(key) {
      const t = now();
      const arr = live(key, t);
      const r = result(arr, t);
      if (!r.ok) return r;
      if (!hits.has(key) && hits.size >= maxKeys) prune(t);
      const cur = hits.get(key) ?? [];
      cur.push(t);
      hits.set(key, cur);
      return { ...r, remaining: r.remaining - 1 };
    },
    peek(key) {
      const t = now();
      return result(live(key, t), t);
    },
    size: () => hits.size,
  };
}

/** Хүсэлтийн эх IP. Vercel `x-forwarded-for`-ийн эхний хаягт жинхэнэ client IP-г тавина. */
export function clientKey(headers: Headers): string {
  const xff = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = xff || headers.get("x-real-ip")?.trim() || "unknown";
  return ip.slice(0, 64);
}
