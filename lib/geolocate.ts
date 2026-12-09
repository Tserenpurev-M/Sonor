// Хэрэглэгчийн одоогийн байршлыг (браузерын Geolocation API) авах туслах функцууд.
// Байршлыг серверт хадгалахгүй — зөвхөн /api/location руу lat/lng болж очно, газрын зураг дээр дарсантай адил.

/** Улаанбаатарын 9 дүүргийн (Багануур, Налайх, Багахангай орно) 204 хорооны хилийг бүрэн багтаах хүрээ + ~5 км зай */
export const UB_BOUNDS = { minLat: 47.25, maxLat: 48.32, minLng: 106.30, maxLng: 108.56 } as const;

export const isInUlaanbaatar = (lat: number, lng: number) =>
  lat >= UB_BOUNDS.minLat && lat <= UB_BOUNDS.maxLat && lng >= UB_BOUNDS.minLng && lng <= UB_BOUNDS.maxLng;

export type GeoStatus = "idle" | "locating" | "ok" | "denied" | "unavailable" | "timeout" | "outside" | "unsupported";

export interface GeoFix { lat: number; lng: number; accuracy: number }

/** Энгийн хэлээр бичсэн мессеж (мэргэжлийн үг хэрэглэхгүй) */
export const GEO_MESSAGE: Record<Exclude<GeoStatus, "idle" | "ok">, string> = {
  locating: "Таны байршлыг тодорхойлж байна…",
  denied: "Байршил ашиглах зөвшөөрөл өгөөгүй байна. Браузерын тохиргооноос зөвшөөрөх эсвэл газрын зураг дээр дарж сонгоно уу.",
  unavailable: "Таны байршлыг тодорхойлж чадсангүй. Газрын зураг дээр дарж сонгоно уу.",
  timeout: "Байршил тодорхойлоход удаж байна. Дахин оролдох эсвэл газрын зураг дээр дарж сонгоно уу.",
  outside: "Та Улаанбаатараас гадна байна. Газрын зураг дээр дарж байршлаа сонгоно уу.",
  unsupported: "Энэ браузер байршил тодорхойлохыг дэмжихгүй байна. Газрын зураг дээр дарж сонгоно уу.",
};

/** GeolocationPositionError.code → төлөв (1 PERMISSION_DENIED, 2 POSITION_UNAVAILABLE, 3 TIMEOUT) */
export const statusFromErrorCode = (code: number): GeoStatus =>
  code === 1 ? "denied" : code === 3 ? "timeout" : "unavailable";

/** Нарийвчлалыг ойлгомжтой бичих: «±35 м», «±1.2 км» */
export const accuracyLabel = (m: number) =>
  m < 1000 ? `±${Math.round(m)} м` : `±${(m / 1000).toFixed(1).replace(/\.0$/, "")} км`;

/** Браузерээс одоогийн байршлыг нэг удаа авна. Алдаа гарвал GeoStatus-аар reject хийнэ. */
export function locateOnce(timeoutMs = 12_000): Promise<GeoFix> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return reject("unsupported" satisfies GeoStatus);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const fix = { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy };
        if (!isInUlaanbaatar(fix.lat, fix.lng)) reject("outside" satisfies GeoStatus);
        else resolve(fix);
      },
      (e) => reject(statusFromErrorCode(e.code)),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

/** Зөвшөөрлийг өмнө нь татгалзсан эсэх (дахин асуухгүйн тулд). Мэдэгдэхгүй бол null. */
export async function permissionState(): Promise<PermissionState | null> {
  try {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return null;
    return (await navigator.permissions.query({ name: "geolocation" })).state;
  } catch {
    return null;
  }
}
