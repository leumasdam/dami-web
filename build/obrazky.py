"""Zľahčenie obrázkov webu (spúšťať pred buildom, opakovane bezpečné).

1. assets/p/*.jpg  -> assets/p/*.webp  (max 1000 px, q80); build potom v katalógu použije .webp
2. v2/img/**/*.png väčšie ako 60 kB -> .webp s priehľadnosťou (max 1000 px, q82)
3. veľké fotky v v2/img (nad 150 kB) prekódované na q72 a zmenšené na max 2000 px
   (len raz: hotové sú zapísané v build/obrazky-hotove.txt)
4. -m.webp (640 px) k fotkám hero a dlaždíc, ktoré ho ešte nemajú

python build/obrazky.py
"""
import os, sys, glob
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
SKIP_DIRS = ("v2/img/sup/",)          # fotky dodávateľov už sú malé webp
HOTOVE = "build/obrazky-hotove.txt"
hotove = set(open(HOTOVE, encoding="utf8").read().split()) if os.path.exists(HOTOVE) else set()
stat = {"jpg": [0, 0, 0], "png": [0, 0, 0], "foto": [0, 0, 0], "m": [0, 0, 0]}

def kb(n): return f"{n / 1024 / 1024:.1f} MB" if n > 1024 * 1024 else f"{n // 1024} kB"

def save(im, out, q, maxw, alpha=False):
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA" if alpha or "transparency" in im.info or im.mode in ("LA", "P") else "RGB")
    if im.mode == "RGBA" and im.getextrema()[3][0] == 255:
        im = im.convert("RGB")
    if im.width > maxw:
        im = im.resize((maxw, round(im.height * maxw / im.width)), Image.LANCZOS)
    tmp = out + ".tmp"
    im.save(tmp, "WEBP", quality=q, method=6, alpha_quality=90)
    os.replace(tmp, out)

def novsi(src, out): return not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src)

# 1. fotky produktov
for f in sorted(glob.glob("assets/p/*.jpg")):
    out = f[:-4] + ".webp"
    if not novsi(f, out): continue
    save(Image.open(f), out, 80, 1000)
    s = stat["jpg"]; s[0] += 1; s[1] += os.path.getsize(f); s[2] += os.path.getsize(out)

# 2. PNG výrezy (logá a malé ikony nechávame)
for f in sorted(glob.glob("v2/img/**/*.png", recursive=True)):
    f = f.replace("\\", "/")
    if any(f.startswith(d) for d in SKIP_DIRS) or os.path.getsize(f) < 60 * 1024: continue
    out = f[:-4] + ".webp"
    if not novsi(f, out): continue
    save(Image.open(f), out, 82, 1000, alpha=True)
    s = stat["png"]; s[0] += 1; s[1] += os.path.getsize(f); s[2] += os.path.getsize(out)

# 3. veľké fotky: prekódovať raz
for f in sorted(glob.glob("v2/img/**/*.webp", recursive=True)):
    f = f.replace("\\", "/")
    if any(f.startswith(d) for d in SKIP_DIRS) or f in hotove: continue
    if f.endswith(("-m.webp", "-sm.webp", "-t.webp")): continue
    o = os.path.getsize(f)
    if o < 150 * 1024: continue
    im = Image.open(f); im.load()
    save(im, f, 72, 2000)
    n = os.path.getsize(f)
    hotove.add(f)
    s = stat["foto"]; s[0] += 1; s[1] += o; s[2] += n

# 4. mobilné verzie k veľkým fotkám
for f in sorted(glob.glob("v2/img/*.webp") + glob.glob("v2/img/hero/*.webp")):
    f = f.replace("\\", "/")
    if f.endswith(("-m.webp", "-sm.webp", "-t.webp")) or "/cut-" in f: continue
    out = f[:-5] + "-m.webp"
    im = Image.open(f)
    if im.width <= 900 or not novsi(f, out): continue
    save(im, out, 74, 640)
    s = stat["m"]; s[0] += 1; s[1] += os.path.getsize(f); s[2] += os.path.getsize(out)

open(HOTOVE, "w", encoding="utf8").write("\n".join(sorted(hotove)) + "\n")
for k, (n, a, b) in stat.items():
    if n: print(f"{k}: {n} súborov, {kb(a)} -> {kb(b)} ({100 - round(100 * b / a)} % menej)")
print("hotovo")
