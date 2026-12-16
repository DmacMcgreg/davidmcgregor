# /// script
# requires-python = ">=3.11"
# dependencies = ["numpy", "pillow", "imageio", "imageio-ffmpeg"]
# ///
"""Turn the three 1080p Omni transitions into the scroll film's frame sets.

Frames are picked at equal steps of visual change, not time: fast moments keep every frame,
settling moments keep few. Scrolling then shows about the same change per pixel throughout.

usage: uv run encode.py OUT_DIR [PER_CLIP=64] [DESKTOP_Q=64] [PHONE_Q=60] [PHONE_W=640]
"""
import glob
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import imageio.v3 as iio
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.abspath(sys.argv[1])
PER_CLIP = int(sys.argv[2]) if len(sys.argv) > 2 else 64
DQ = int(sys.argv[3]) if len(sys.argv) > 3 else 64
MQ = int(sys.argv[4]) if len(sys.argv) > 4 else 60
MW = int(sys.argv[5]) if len(sys.argv) > 5 else 640
DW, DH = 1600, 900
CROP_X0 = 0.45  # phones get the right 55% of the frame, where the subjects are
CLIPS = [("t1", 134), ("t2", 118), ("t3", 143)]  # keep source frames [0, end)
PNG = os.path.join(HERE, "png")


def source(name):
    hd = sorted(glob.glob(os.path.join(HERE, "hd", name, "**", "*.mp4"), recursive=True))
    return hd[0] if hd else os.path.join(HERE, f"{name}.mp4")


def pick(small, n):
    d = np.abs(np.diff(small, axis=0)).mean((1, 2))
    m = np.maximum(d, 0.15 * d.mean())
    c = np.concatenate([[0.0], np.cumsum(m)])
    out = []
    for t in np.linspace(0, c[-1], n):
        i = int(np.argmin(np.abs(c - t)))
        if not out or i > out[-1]:
            out.append(i)
    return out


def webp(src, dst, q, extra=()):
    subprocess.run(["cwebp", "-quiet", "-q", str(q), "-m", "6", "-sharp_yuv", *extra, src, "-o", dst], check=True)


os.makedirs(PNG, exist_ok=True)
for sub in ("desktop", "mobile"):
    os.makedirs(os.path.join(OUT, sub), exist_ok=True)
    for f in glob.glob(os.path.join(OUT, sub, "*.webp")):
        os.remove(f)

jobs = []
counts = []
k = 0
mobile_size = None
for name, end in CLIPS:
    path = source(name)
    small = []
    for i, fr in enumerate(iio.imiter(path)):
        if i >= end:
            break
        small.append(fr[::8, ::8].astype(np.float32).mean(2))
    small = np.stack(small)
    sel = pick(small, PER_CLIP)
    counts.append(len(sel))
    want = set(sel)
    for i, fr in enumerate(iio.imiter(path)):
        if i >= end:
            break
        if i not in want:
            continue
        im = Image.fromarray(fr).convert("RGB")
        w, h = im.size
        d = os.path.join(PNG, f"d{k:04d}.png")
        im.resize((DW, DH), Image.LANCZOS).save(d)
        x0 = round(CROP_X0 * w)
        crop = im.crop((x0, 0, w, h))
        mh = round(MW * crop.size[1] / crop.size[0])
        mobile_size = (MW, mh)
        m = os.path.join(PNG, f"m{k:04d}.png")
        crop.resize((MW, mh), Image.LANCZOS).save(m)
        jobs.append((d, os.path.join(OUT, "desktop", f"{k:04d}.webp"), DQ))
        jobs.append((m, os.path.join(OUT, "mobile", f"{k:04d}.webp"), MQ))
        k += 1
    print(name, os.path.basename(path), "picked", len(sel), "of", end, "first", sel[:6], "last", sel[-4:])

with ThreadPoolExecutor(8) as ex:
    list(ex.map(lambda j: webp(*j), jobs))

total = k
keyframes = [0, counts[0], counts[0] + counts[1], total - 1]
manifest = {
    "frames": total,
    "width": DW,
    "height": DH,
    "loop": False,
    "keyframes": keyframes,
    "mobile": {"width": mobile_size[0], "height": mobile_size[1]},
}
with open(os.path.join(OUT, "manifest.json"), "w") as f:
    json.dump(manifest, f, indent=2)

webp(os.path.join(PNG, "d0000.png"), os.path.join(OUT, "poster.webp"), 80)
webp(os.path.join(PNG, "m0000.png"), os.path.join(OUT, "poster-m.webp"), 78)
for i in range(1, 5):
    src = os.path.join(HERE, f"k{i}.jpg")
    tmp = os.path.join(PNG, f"k{i}.png")
    Image.open(src).convert("RGB").resize((1920, 1080), Image.LANCZOS).save(tmp)
    webp(tmp, os.path.join(OUT, f"k{i}.webp"), 80)


def size(pattern):
    return sum(os.path.getsize(p) for p in glob.glob(os.path.join(OUT, pattern)))


print(json.dumps(manifest))
print("desktop %.2f MB, mobile %.2f MB, extras %.2f MB" % (
    size("desktop/*.webp") / 2**20, size("mobile/*.webp") / 2**20, size("*.webp") / 2**20))
