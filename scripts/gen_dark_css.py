"""src/dark.css generatori (2026-12-13). Ilova ranglari Tailwind klasslarida qattiq yozilgan (1200+ slate, 360+ white),
shuning uchun qorong'i rejim CSS darajasida: html.dark ostida palitra o'zgaruvchilari qayta belgilanadi, `white`
asosli fonlar esa klass nomi bo'yicha (text-white tugmalarda oq qolishi uchun --color-white'ga tegilmaydi).
Qayta yaratish: python scripts/gen_dark_css.py  (yangi bg-white/NN varianti qo'shilsa)."""
import os, re

ROOT = os.path.join(os.path.dirname(__file__), "..", "src")
CARD = (22, 26, 34)        # #161a22 — karta foni
PAGE = "#0e1116"

SLATE = {"50": "#12161d", "100": "#1a1f28", "200": "#262d39", "300": "#3a4352", "400": "#6b7686", "500": "#8e99a8",
         "600": "#aab4c2", "700": "#c4ccd8", "800": "#dde3ea", "900": "#eef2f6", "950": "#f8fafc"}
# rang: (500, 400, 300, 200, 100)
HUES = {
    "blue": ("#3b82f6", "#60a5fa", "#93c5fd", "#bfdbfe", "#dbeafe"), "purple": ("#a855f7", "#c084fc", "#d8b4fe", "#e9d5ff", "#f3e8ff"),
    "rose": ("#f43f5e", "#fb7185", "#fda4af", "#fecdd3", "#ffe4e6"), "emerald": ("#10b981", "#34d399", "#6ee7b7", "#a7f3d0", "#d1fae5"),
    "amber": ("#f59e0b", "#fbbf24", "#fcd34d", "#fde68a", "#fef3c7"), "sky": ("#0ea5e9", "#38bdf8", "#7dd3fc", "#bae6fd", "#e0f2fe"),
    "violet": ("#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe", "#ede9fe"), "orange": ("#f97316", "#fb923c", "#fdba74", "#fed7aa", "#ffedd5"),
    "indigo": ("#6366f1", "#818cf8", "#a5b4fc", "#c7d2fe", "#e0e7ff"), "pink": ("#ec4899", "#f472b6", "#f9a8d4", "#fbcfe8", "#fce7f3"),
    "cyan": ("#06b6d4", "#22d3ee", "#67e8f9", "#a5f3fc", "#cffafe"), "green": ("#22c55e", "#4ade80", "#86efac", "#bbf7d0", "#dcfce7"),
    "red": ("#ef4444", "#f87171", "#fca5a5", "#fecaca", "#fee2e2"), "teal": ("#14b8a6", "#2dd4bf", "#5eead4", "#99f6e4", "#ccfbf1"),
    "fuchsia": ("#d946ef", "#e879f9", "#f0abfc", "#f5d0fe", "#fae8ff"), "yellow": ("#eab308", "#facc15", "#fde047", "#fef08a", "#fef9c3"),
    "lime": ("#84cc16", "#a3e635", "#bef264", "#d9f99d", "#ecfccb"),
}

lines = ["/* AVTOMATIK — scripts/gen_dark_css.py. Qo'lda tahrirlamang. */", "html.dark {", f"  color-scheme: dark;"]
for scale in ("slate", "gray", "zinc", "neutral", "stone"):
    for k, v in SLATE.items():
        lines.append(f"  --color-{scale}-{k}: {v};")
for h, (c500, c400, c300, c200, c100) in HUES.items():
    lines += [f"  --color-{h}-50: color-mix(in oklab, {c500} 12%, {PAGE});",
              f"  --color-{h}-100: color-mix(in oklab, {c500} 20%, {PAGE});",
              f"  --color-{h}-200: color-mix(in oklab, {c500} 32%, {PAGE});",
              f"  --color-{h}-700: {c400};", f"  --color-{h}-800: {c300};",
              f"  --color-{h}-900: {c200};", f"  --color-{h}-950: {c100};"]
lines.append("}")
lines += [f"html.dark body {{ background-color: {PAGE}; color: {SLATE['900']}; }}",
          "html.dark input, html.dark textarea, html.dark select { color-scheme: dark; }",
          "html.dark ::placeholder { color: #6b7686; }"]

# white asosli klasslar — kodda haqiqatda uchraganlari
src = ""
for d, _, fs in os.walk(ROOT):
    for f in fs:
        if f.endswith((".tsx", ".ts")):
            src += open(os.path.join(d, f), encoding="utf-8").read()
tokens = set(re.findall(r"(?<![\w-])((?:hover:|active:|focus:)?(?:bg|from|via|to|border|ring|divide)-white(?:/\d{1,3})?)(?![\w/-])", src))
STATE = {"hover:": ":hover", "active:": ":active", "focus:": ":focus"}


def esc(c):
    return re.sub(r"([:/\[\]#.])", r"\\\1", c)


rules = []
for t in sorted(tokens):
    pre = next((p for p in STATE if t.startswith(p)), "")
    base = t[len(pre):]
    kind, _, alpha = base.partition("-white")
    a = int(alpha[1:]) / 100 if alpha else 1
    col = f"rgb({CARD[0]} {CARD[1]} {CARD[2]} / {a:g})"
    sel = f"html.dark .{esc(t)}{STATE.get(pre, '')}"
    if kind == "bg":
        rules.append(f"{sel} {{ background-color: {col}; }}")
    elif kind in ("from", "via", "to"):
        rules.append(f"{sel} {{ --tw-gradient-{kind}: {col}; }}")
    elif kind == "border":
        rules.append(f"{sel} {{ border-color: rgb(58 67 82 / {a:g}); }}")
    elif kind == "ring":
        rules.append(f"{sel} {{ --tw-ring-color: {col}; }}")
    elif kind == "divide":
        rules.append(f"{sel} > :not(:last-child) {{ border-color: rgb(58 67 82 / {a:g}); }}")
lines += rules

# qoramtir "chip"/tugmalar (bg-slate-800/900/950 + text-white) — palitra teskari bo'lgani uchun och bo'lib qolmasin
for t in sorted(set(re.findall(r"(?<![\w-])((?:hover:)?bg-(?:slate|gray|zinc)-(?:800|900|950)(?:/\d{1,3})?)(?![\w/-])", src))):
    pre = "hover:" if t.startswith("hover:") else ""
    alpha = t.split("/")[1] if "/" in t else None
    a = int(alpha) / 100 if alpha else 1
    lines.append(f"html.dark .{esc(t)}{':hover' if pre else ''} {{ background-color: rgb(46 55 70 / {a:g}); }}")

# ixtiyoriy (arbitrary) och fonlar
for hexv, to in (("FAFBFD", PAGE), ("FAFAFC", PAGE), ("E9ECF2", PAGE), ("F4F1EA", PAGE), ("F8FAFC", PAGE)):
    for t in sorted(set(re.findall(rf"(?<![\w-])((?:bg|from|via|to)-\[#{hexv}\](?:/\d{{1,3}})?)", src, re.I))):
        kind = t.split("-[")[0]
        prop = "background-color" if kind == "bg" else f"--tw-gradient-{kind}"
        lines.append(f"html.dark .{esc(t)} {{ {prop}: {to}; }}")

open(os.path.join(ROOT, "dark.css"), "w", encoding="utf-8", newline="\n").write("\n".join(lines) + "\n")
print("dark.css:", len(lines), "qator,", len(tokens), "white klass")
