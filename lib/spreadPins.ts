// Газрын зураг дээрх дугаартай тэмдгүүдийг давхцахгүй болгоно (дэлгэцийн пикселээр).
// Давхцаж буй хос бүрийг бие биенээс нь түлхэнэ; давхцалгүй тэмдэг хөдлөхгүй. Бодит цэг рүү зураас татна (KhorooMap).

export interface Px { x: number; y: number }

/** gap = тэмдгийн диаметр (px). Буцаах цэг бүрийн хоорондын зай ≥ gap (≈). Тодорхой үр дүнтэй (санамсаргүй тоогүй). */
export function spreadPins(points: Px[], gap: number, iterations = 300): Px[] {
  const p = points.map((q) => ({ x: q.x, y: q.y }));
  for (let it = 0; it < iterations; it++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        let dx = p[j].x - p[i].x, dy = p[j].y - p[i].y;
        let d = Math.hypot(dx, dy);
        if (d >= gap - 0.01) continue;
        if (d < 1e-6) { const a = (j * 2.399963) % (2 * Math.PI); dx = Math.cos(a); dy = Math.sin(a); d = 1; } // алтан өнцөг
        const push = ((gap - d) / 2 + 0.05) / d;
        p[i].x -= dx * push; p[i].y -= dy * push;
        p[j].x += dx * push; p[j].y += dy * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p.map((q, i) => (q.x === points[i].x && q.y === points[i].y ? points[i] : q));
}
