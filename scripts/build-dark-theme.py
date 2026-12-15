"""Dark mode өнгөний давхарга үүсгэнэ → app/dark-theme.css  (python3 scripts/build-dark-theme.py)

Санаа: 2 300 мөр компонентод dark: класс тараахын оронд Tailwind-ийн өнгөний хувьсагчдыг .dark дотор толин
эргүүлнэ. Саарал (slate): эргүүлж, бичгийг нэг шат цайвар болгоно (gray_map). Өнгөт (sky, amber …): 50–300 ↔ 950–700,
харин 400–600 хэвээр (цагаан бичигтэй товч, тэмдэг өнгөө хадгална).
Газрын зураг өөрчлөгдөхгүй: Leaflet-ийн хавтан зураг, хорооны онооны өнгө (lib/fit.ts FIT_SCALE hex) энэ
хувьсагчийг ашигладаггүй.
АНХААР: .dark дотор «slate-900» гэх мэт нэр өөр өнгө заана. Тогтмол өнгө хэрэгтэй бол dark:text-[#0f172a]
гэх мэт hex бич.
"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
theme = (root / "node_modules/tailwindcss/theme.css").read_text()
vals = dict(re.findall(r"--color-([a-z]+-\d+):\s*([^;]+);", theme))
GRAY = ["slate"]
TINTS = ["sky", "amber", "red", "rose", "emerald", "green", "lime", "violet", "indigo", "orange", "yellow", "blue", "teal", "cyan", "purple", "pink"]
# хуудас = 950, карт (bg-white) = 900, карт доторх саарал талбай = 800 … бичиг нэг шат цайвар (уншигдах)
gray_map = {50: 950, 100: 800, 200: 700, 300: 600, 400: 500, 500: 400, 600: 300, 700: 200, 800: 100, 900: 50, 950: 50}
tint_map = {50: 950, 100: 900, 200: 800, 300: 700, 700: 300, 800: 200, 900: 100, 950: 50}
lines = []
for fam, m in [(f, gray_map) for f in GRAY] + [(f, tint_map) for f in TINTS]:
    for a, b in m.items():
        if a == b: continue
        lines.append(f"  --color-{fam}-{a}: {vals[f'{fam}-{b}']};")
SURFACE = "oklch(20.8% 0.042 265.755)"  # slate-900 эх утга — карт, header-ийн гадаргуу
css = f"""/* ҮҮСГЭСЭН ФАЙЛ — scripts/build-dark-theme.py. Гараар бүү засаарай. */
.dark {{
  color-scheme: dark;
  --dk-surface: {SURFACE};
{chr(10).join(lines)}
}}
/* Цагаан гадаргуу → бараан (text-white хэвээр үлдэх тул --color-white-ийг өөрчлөхгүй) */
.dark .bg-white, .dark .hover\\:bg-white:hover {{ background-color: var(--dk-surface); }}
"""
for a in (95, 90, 85, 80, 70):
    css += f".dark .bg-white\\/{a} {{ background-color: color-mix(in oklab, var(--dk-surface) {a}%, transparent); }}\n"
css += ".dark .to-white { --tw-gradient-to: var(--dk-surface); }\n"
(root / "app/dark-theme.css").write_text(css)
print("wrote", len(lines), "vars")
