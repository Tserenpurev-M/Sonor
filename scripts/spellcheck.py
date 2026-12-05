#!/usr/bin/env python3
"""Монгол үсгийн алдаа шалгагч: UI, lib, README доторх бүх кирилл үгийг hunspell-ээр шалгана.

  npm run spellcheck

Шаардлага: hunspell (`brew install hunspell`). Толь бичгийг (LibreOffice mn_MN, zuv.bichig.dev)
анх ажиллахад .cache/spell/ руу татна (git-д орохгүй). Алдаатай үг олдвол exit 1.
"""
import pathlib, re, shutil, subprocess, sys, urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "spell"
BASE = "https://raw.githubusercontent.com/LibreOffice/dictionaries/master/mn_MN/"
FILES = [*ROOT.joinpath("app").rglob("*.ts*"), *ROOT.joinpath("components").glob("*.tsx"),
         *ROOT.joinpath("lib").glob("*.ts"), ROOT / "README.md"]
# Зөв боловч толь бичиг танихгүй үгс:
#  - тоо/товчлолд залгасан нөхцөл: "10-ыг", "60%-иас", "POI-н", "1-р"
#  - "руу/рүү" (толь бичиг хуучин "уруу" хэлбэрийг санал болгодог)
#  - "шоп" — "Кофе шоп" нийтлэг нэр
ALLOW = {"д", "т", "ыг", "ийг", "г", "аас", "ээс", "оос", "өөс", "иас", "н", "ын", "ийн", "р", "руу", "рүү", "шоп"}

if not shutil.which("hunspell"):
    sys.exit("hunspell алга — `brew install hunspell` ажиллуулна уу.")
CACHE.mkdir(parents=True, exist_ok=True)
for ext in ("aff", "dic"):
    p = CACHE / f"mn_MN.{ext}"
    if not p.exists():
        print(f"Толь бичиг татаж байна: mn_MN.{ext}")
        urllib.request.urlretrieve(BASE + p.name, p)

where: dict[str, set[str]] = {}
for f in FILES:
    for w in re.findall(r"[А-Яа-яЁёӨөҮү]+", f.read_text(encoding="utf-8")):
        where.setdefault(w, set()).add(str(f.relative_to(ROOT)))

out = subprocess.run(["hunspell", "-d", str(CACHE / "mn_MN"), "-a"], input="\n".join(sorted(where)),
                     capture_output=True, text=True, check=True).stdout
bad = []
for line in out.splitlines():
    if line and line[0] in "&#":
        parts = line.split(":", 1)
        word = parts[0].split()[1]
        if word in ALLOW:
            continue
        sugg = parts[1].strip() if len(parts) > 1 else "—"
        bad.append(f"  {word:<20} → {sugg}   ({', '.join(sorted(where[word]))})")

print(f"{len(where)} үг шалгалаа.")
if bad:
    print("Толь бичигт таарахгүй үг:\n" + "\n".join(bad))
    sys.exit(1)
print("Алдаа олдсонгүй ✓")
