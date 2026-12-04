"""Feature → percentile rank in [0,1] among cells that have buildings."""
from __future__ import annotations

INVERTED = {"main_road_dist_m"}  # nearer = better


def _ranks(values: dict[str, float]) -> dict[str, float]:
    items = sorted(values.items(), key=lambda kv: kv[1])
    n = len(items)
    if n == 1:
        return {items[0][0]: 1.0}
    out, i = {}, 0
    while i < n:
        j = i
        while j + 1 < n and items[j + 1][1] == items[i][1]:
            j += 1
        r = (i + j) / 2 / (n - 1)  # average rank of the tie group
        for k in range(i, j + 1):
            out[items[k][0]] = r
        i = j + 1
    return out


def percentiles(cells: dict[str, dict], features: list[str]) -> dict[str, dict[str, float | None]]:
    live = {h: c for h, c in cells.items() if c.get("building_count", 0) > 0}
    out: dict[str, dict[str, float | None]] = {h: {} for h in live}
    for f in features:
        vals = {h: c[f] for h, c in live.items() if c.get(f) is not None}
        if f in INVERTED:
            vals = {h: -v for h, v in vals.items()}
        ranks = _ranks(vals) if vals else {}
        for h in live:
            out[h][f] = ranks.get(h)
    return out
