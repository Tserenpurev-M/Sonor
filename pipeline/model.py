"""Хорооны статистик загвар → data/khoroo_model.json

Хичээлийн аргууд (AI Changemakers 100x100):
  * Class #6  — тайлбарлах статистик: медиан, перцентиль, Spearman корреляц (корреляц ≠ учир шалтгаан),
                 bootstrap итгэлцлийн интервал.
  * Class #8  — K-means clustering: 204 хороог «Хотын төв / Орон сууцны бүс / Гэр хороолол / Сийрэг» болгон бүлэглэнэ.
  * Class #9  — Logistic regression + stratified 5-fold cross-validation, confusion matrix, accuracy-ийн урхи
                 (суурь түвшин), AUC. Scaler-ийг зөвхөн train fold дээр fit хийнэ (data leakage-гүй).

Зорилт (y): тухайн хороонд энэ төрлийн бизнес (OSM-д) БҮРТГЭЛТЭЙ эсэх. Өөрөөр хэлбэл загвар
«энэ төрлийн бизнес оршдог газруудтай хэр төстэй вэ» гэдгийг сурна — ашиг, борлуулалтыг БИШ.
Оролт (X): нягтууд (км² тутамд) — хэмжээний гажуудал (том талбайтай хороо) арилгахын тулд тоо биш нягт.
Зорилтын ангиллыг оролтоос хасна (leakage-гүй).

Гадны ML сан хэрэглэхгүй (numpy) — алхам бүр ил тод. Ажиллуулах: .venv/bin/python pipeline/model.py
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
KHOROO = ROOT / "data" / "khoroo.json"
POIS = ROOT / "data" / "poi_points.json"
OUT = ROOT / "data" / "khoroo_model.json"

SEED = 42
COMMERCE = ["cafe", "restaurant", "grocery", "salon", "mall"]
ANCHORS = ["school", "university", "hospital", "tourism"]  # хүн татдаг байгууламж (бизнесийн зорилтоос тусдаа)

# бизнесийн төрөл → зорилтын OSM ангилал (lib/businessTypes.ts-тэй ижил)
TARGETS: dict[str, list[str]] = {
    "coffee": ["cafe"],
    "restaurant": ["restaurant"],
    "retail": ["grocery", "mall"],
    "office_service": ["office", "salon"],
    "other": COMMERCE,  # «Бусад»: худалдаа, үйлчилгээ ерөнхийдөө идэвхтэй эсэх
}
MIN_COMMERCE_FOR_SHARE = 5  # цөөн газраас эзлэх хувь бодвол санамсаргүй хэлбэлзэл их (жижиг түүвэр)
MAX_POSITIVE_SHARE = 0.6  # эерэг ангилал 60%-иас хэтэрвэл босгыг өсгөнө (accuracy-ийн урхи — Class #9)


def threshold_for(counts: np.ndarray) -> int:
    """Хамгийн бага бүхэл босго t ≥ 1: (counts ≥ t)-ийн хувь ≤ 60%."""
    t = 1
    while (counts >= t).mean() > MAX_POSITIVE_SHARE:
        t += 1
    return t


# ── Тайлбарлах статистик ──────────────────────────────────────────────────────

def rank(a: np.ndarray) -> np.ndarray:
    """Дундаж эрэмбэ (тэнцүү утгад ижил эрэмбэ)."""
    order = a.argsort(kind="mergesort")
    r = np.empty(len(a))
    r[order] = np.arange(len(a))
    for v in np.unique(a):
        m = a == v
        r[m] = r[m].mean()
    return r


def spearman(x: np.ndarray, y: np.ndarray) -> float:
    rx, ry = rank(x), rank(y)
    return float(np.corrcoef(rx, ry)[0, 1])


def pct_of(values: np.ndarray, v: float) -> int:
    """v нь values-ийн хэдэн хувиас их вэ (тэнцүүг хагас) — lib/fit.ts percentileOf-той ижил."""
    below = (values < v).sum()
    equal = (values == v).sum()
    return int(round((below + equal / 2) / len(values) * 100))


# ── K-means (Class #8) ────────────────────────────────────────────────────────

def kmeans(X: np.ndarray, k: int, n_init: int = 30, iters: int = 200, seed: int = 0) -> tuple[np.ndarray, np.ndarray, float]:
    rng = np.random.default_rng(seed)
    best = None
    for _ in range(n_init):
        # k-means++ эхлэл
        c = [X[rng.integers(len(X))]]
        for _ in range(1, k):
            d2 = np.min([((X - ci) ** 2).sum(1) for ci in c], axis=0)
            c.append(X[rng.choice(len(X), p=d2 / d2.sum())])
        C = np.array(c)
        for _ in range(iters):
            lab = ((X[:, None, :] - C[None]) ** 2).sum(2).argmin(1)
            newC = np.array([X[lab == j].mean(0) if (lab == j).any() else C[j] for j in range(k)])
            if np.allclose(newC, C):
                break
            C = newC
        inertia = float(((X - C[lab]) ** 2).sum())
        if best is None or inertia < best[2]:
            best = (lab, C, inertia)
    return best


def silhouette(X: np.ndarray, lab: np.ndarray) -> float:
    D = np.sqrt(((X[:, None, :] - X[None]) ** 2).sum(2))
    s = []
    for i in range(len(X)):
        same = lab == lab[i]
        if same.sum() <= 1:
            s.append(0.0)
            continue
        a = D[i, same].sum() / (same.sum() - 1)
        b = min(D[i, lab == j].mean() for j in set(lab) if j != lab[i])
        s.append((b - a) / max(a, b))
    return float(np.mean(s))


# ── Logistic regression (Class #9) ───────────────────────────────────────────

def fit_logistic(X: np.ndarray, y: np.ndarray, l2: float = 1.0, iters: int = 50) -> np.ndarray:
    """Newton (IRLS) + L2 (intercept-д L2 хэрэглэхгүй). X-д intercept багана аль хэдийн бий."""
    w = np.zeros(X.shape[1])
    R = np.eye(X.shape[1]) * l2
    R[0, 0] = 0
    for _ in range(iters):
        p = 1 / (1 + np.exp(-X @ w))
        g = X.T @ (p - y) + R @ w
        H = (X * (p * (1 - p))[:, None]).T @ X + R
        step = np.linalg.solve(H, g)
        w -= step
        if np.abs(step).max() < 1e-8:
            break
    return w


def predict(X: np.ndarray, w: np.ndarray) -> np.ndarray:
    return 1 / (1 + np.exp(-X @ w))


def standardize(train: np.ndarray, *others: np.ndarray):
    mu, sd = train.mean(0), train.std(0)
    sd[sd == 0] = 1
    f = lambda A: np.c_[np.ones(len(A)), (A - mu) / sd]
    return (f(train), *[f(o) for o in others])


def auc(y: np.ndarray, p: np.ndarray) -> float:
    """Mann–Whitney: эерэг жишээ сөрөгөөс өндөр магадлал авах магадлал."""
    r = rank(p)
    n1, n0 = y.sum(), len(y) - y.sum()
    return float((r[y == 1].sum() + n1 - n1 * (n1 + 1) / 2) / (n1 * n0)) if n1 and n0 else float("nan")


def stratified_folds(y: np.ndarray, k: int, seed: int) -> list[np.ndarray]:
    rng = np.random.default_rng(seed)
    folds = [[] for _ in range(k)]
    for cls in (0, 1):
        idx = np.where(y == cls)[0]
        rng.shuffle(idx)
        for i, j in enumerate(idx):
            folds[i % k].append(j)
    return [np.array(sorted(f)) for f in folds]


def main() -> None:
    kh = json.loads(KHOROO.read_text(encoding="utf-8"))["khoroos"]
    pois = json.loads(POIS.read_text(encoding="utf-8"))
    ids = [k["id"] for k in kh]
    pos = {i: n for n, i in enumerate(ids)}
    kinds = sorted({p["kind"] for p in pois})
    cnt = {kd: np.zeros(len(ids)) for kd in kinds}
    for p in pois:
        if p.get("khoroo_id") in pos:
            cnt[p["kind"]][pos[p["khoroo_id"]]] += 1
    area = np.array([k["area_km2"] for k in kh], dtype=float)
    hh = np.array([k["households"] for k in kh], dtype=float)
    dens = lambda a: a / area

    hh_d = dens(hh)
    bus_d = dens(cnt["bus_stop"])
    anchor_d = dens(sum(cnt[x] for x in ANCHORS))
    commerce_all = sum(cnt[x] for x in COMMERCE)
    L = np.log1p

    # ── K-means: хорооны төрөл ──
    Xk = np.c_[L(hh_d), L(dens(commerce_all)), L(bus_d), L(anchor_d)]
    Xk = (Xk - Xk.mean(0)) / Xk.std(0)
    sil = {k: round(silhouette(Xk, kmeans(Xk, k, seed=SEED)[0]), 3) for k in range(3, 7)}
    lab, C, _ = kmeans(Xk, 4, seed=SEED)
    # Нэрлэх дүрэм (centroid-оор): худалдаа хамгийн идэвхтэй → Хотын төв; өрхийн нягт хамгийн бага → Сийрэг;
    # үлдсэн хоёроос худалдаа илүү идэвхтэй → Орон сууцны бүс, нөгөө → Гэр хороолол.
    center = int(C[:, 1].argmax())
    sparse = int(min((j for j in range(4) if j != center), key=lambda j: C[j, 0]))
    rest = [j for j in range(4) if j not in (center, sparse)]
    apart, ger = sorted(rest, key=lambda j: -C[j, 1])
    names = {center: "city_center", apart: "apartment", ger: "ger", sparse: "sparse"}
    zone = {ids[i]: names[int(lab[i])] for i in range(len(ids))}
    zone_info = {}
    for j, nm in names.items():
        m = lab == j
        zone_info[nm] = {
            "n": int(m.sum()),
            "median_households_per_km2": round(float(np.median(hh_d[m])), 1),
            "median_commerce_per_km2": round(float(np.median(dens(commerce_all)[m])), 2),
            "median_bus_per_km2": round(float(np.median(bus_d[m])), 2),
            "median_area_km2": round(float(np.median(area[m])), 2),
        }

    # ── Бизнес бүрийн загвар ──
    models = {}
    for biz, tk in TARGETS.items():
        target_cnt = sum(cnt[x] for x in tk)
        other_commerce = sum(cnt[x] for x in COMMERCE if x not in tk)
        thr = threshold_for(target_cnt)
        y = (target_cnt >= thr).astype(float)
        feats = {"households_per_km2": hh_d, "bus_per_km2": bus_d, "anchors_per_km2": anchor_d}
        if biz != "other":
            feats["other_commerce_per_km2"] = dens(other_commerce)
        names_f = list(feats)
        X = np.c_[[L(feats[f]) for f in names_f]].T

        # 5-fold stratified CV
        oof = np.zeros(len(y))
        fold_auc = []
        for f in stratified_folds(y, 5, SEED):
            tr = np.setdiff1d(np.arange(len(y)), f)
            Xtr, Xte = standardize(X[tr], X[f])
            w = fit_logistic(Xtr, y[tr])
            oof[f] = predict(Xte, w)
            fold_auc.append(auc(y[f], oof[f]))
        pred = (oof >= 0.5).astype(float)
        tp = int(((pred == 1) & (y == 1)).sum()); tn = int(((pred == 0) & (y == 0)).sum())
        fp = int(((pred == 1) & (y == 0)).sum()); fn = int(((pred == 0) & (y == 1)).sum())

        # бүх өгөгдөл дээрх эцсийн загвар + bootstrap 90% интервал (Class #6)
        Xall, = standardize(X)
        w = fit_logistic(Xall, y)
        p = predict(Xall, w)
        rng = np.random.default_rng(SEED)
        boots = []
        for _ in range(300):
            s = rng.integers(0, len(y), len(y))
            if y[s].min() == y[s].max():
                continue
            Xs, Xa = standardize(X[s], X)
            boots.append(predict(Xa, fit_logistic(Xs, y[s])))
        B = np.array(boots)
        lo, hi = np.percentile(B, 5, axis=0), np.percentile(B, 95, axis=0)

        # UI-ийн үзүүлэлтүүд (перцентиль 0–100)
        tot = target_cnt + other_commerce
        share = np.where(tot >= MIN_COMMERCE_FOR_SHARE, target_cnt / np.maximum(tot, 1), np.nan)
        valid_share = share[~np.isnan(share)]
        oc_d = dens(other_commerce if biz != "other" else commerce_all)
        per = {}
        for i, kid in enumerate(ids):
            per[kid] = {
                "p": round(float(p[i]), 3), "p_pct": pct_of(p, p[i]), "p_lo": round(float(lo[i]), 3), "p_hi": round(float(hi[i]), 3),
                "activity_pct": pct_of(oc_d, oc_d[i]),
                "same_share": None if np.isnan(share[i]) else round(float(share[i]), 3),
                # ижил төрлийн эзлэх хувь бага → өрсөлдөөн бага; худалдаа огт байхгүй бол хамаарахгүй (null)
                "low_competition_pct": None if (np.isnan(share[i]) or biz == "other") else 100 - pct_of(valid_share, share[i]),
            }
        models[biz] = {
            "target": f"Хороонд {'+'.join(tk)} ≥ {thr} бүртгэлтэй", "threshold": thr,
            "positives": int(y.sum()), "n": len(y),
            "features": names_f,
            "coef_std": {f: round(float(c), 3) for f, c in zip(names_f, w[1:])},
            "spearman_with_count": {f: round(spearman(feats[f], target_cnt), 2) for f in names_f}
                                   | {"households_raw": round(spearman(hh, target_cnt), 2), "area_km2": round(spearman(area, target_cnt), 2)},
            "cv": {
                "folds": 5,
                "auc": round(float(np.nanmean(fold_auc)), 3),
                "auc_by_fold": [round(a, 3) for a in fold_auc],
                "accuracy": round((tp + tn) / len(y), 3),
                "baseline_accuracy": round(max(y.mean(), 1 - y.mean()), 3),
                "confusion": {"tp": tp, "fp": fp, "fn": fn, "tn": tn},
            },
            "bootstrap": {"resamples": len(B), "interval": "90%"},
            "khoroos": per,
        }

    base = {}
    for i, kid in enumerate(ids):
        base[kid] = {
            "zone": zone[kid],
            "area_km2": round(float(area[i]), 3),
            "households_per_km2": round(float(hh_d[i]), 1),
            "households_density_pct": pct_of(hh_d, hh_d[i]),
            "bus_per_km2": round(float(bus_d[i]), 2),
            "bus_pct": pct_of(bus_d, bus_d[i]),
            "counts": {kd: int(cnt[kd][i]) for kd in kinds},
        }

    out = {
        "meta": {
            "built": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "n_khoroo": len(ids), "seed": SEED,
            "method": "K-means (k=4, стандартчилсан log нягт) + logistic regression (L2, IRLS), stratified 5-fold CV, bootstrap 300",
            "kmeans_silhouette": sil,
            "sources": "ҮСХ 2025 өрх; OpenStreetMap POI (pipeline/poi.py); khoroo-map албан бус хил (талбай)",
        },
        "zones": zone_info,
        "khoroos": base,
        "models": models,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")

    print(f"✓ {OUT.relative_to(ROOT)}  ({OUT.stat().st_size // 1024} KB)")
    print("silhouette:", sil)
    for nm, z in zone_info.items():
        print(f"  {nm:12s} n={z['n']:3d}  өрх/км² {z['median_households_per_km2']:>8}  худалдаа/км² {z['median_commerce_per_km2']:>6}  талбай {z['median_area_km2']}")
    for biz, m in models.items():
        cv = m["cv"]
        print(f"  {biz:15s} y=1: {m['positives']:3d}/204  AUC {cv['auc']}  acc {cv['accuracy']} (суурь {cv['baseline_accuracy']})  coef {m['coef_std']}")
    for kid in ["SKHD-21", "SBD-01", "CHD-01", "CHD-17", "BZD-26", "SKHD-32", "KHUD-11"]:
        b = base[kid]
        print(f"  {kid:8s} {b['zone']:12s} өрх/км² {b['households_per_km2']:>8}  office p={models['office_service']['khoroos'][kid]['p']}  cafe p={models['coffee']['khoroos'][kid]['p']}")


if __name__ == "__main__":
    main()
