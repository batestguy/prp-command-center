"""Throwaway: turn the campaign-supplied images.jpg into an embeddable blob.

Nothing here ships. It reads ../images.jpg (a source asset that stays in the
folder and is NOT part of the app) and prints a base64 JPEG data URI for the
--portrait token in :root, which #pfc (§12) paints as its background.

Two differences from gen_crest.py, both deliberate:

  1. NO circular mask, and therefore JPEG rather than PNG. #pfc already carries
     border-radius:50%, and border-radius clips an element's background painting
     area — so a square image is cut to the disc for free. The Stage 6 plan text
     called for an alpha mask; it was written before the disc had a radius and is
     redundant now. Dropping it means no alpha channel, which means JPEG, which
     is markedly smaller for a photograph than any PNG of the same photograph.
  2. The face sits high in the source frame (cap crown near the top edge, chin
     around 78% down), so a centred `cover` crop would clip the cap and leave
     dead kaftan at the bottom. A small recentring crop fixes it at build time,
     where it can be measured, rather than with a background-position nudge in
     CSS, where it could not.

Size budget: the disc is 46 CSS px. At DPR 3 — the highest a phone plausibly
reports — that is 138 device px, so 144 is the honest encode ceiling and
anything above it is bytes nobody can see. Sweep and choose on measurement.

Fail loud, like the other generators here.
"""

import base64
import io
import sys
from pathlib import Path

from PIL import Image

SRC = Path(__file__).resolve().parent.parent / "images.jpg"
BUDGET = 10 * 1024  # base64 bytes; reported, and the sweep is chosen within it

if not SRC.exists():
    sys.exit(f"{SRC} not found — the portrait is a source asset, not a download")

im = Image.open(SRC).convert("RGB")
print(f"source      {SRC.name}  {im.width}x{im.height}  {SRC.stat().st_size:,} bytes")
if im.width != im.height:
    sys.exit(f"expected a square source, got {im.size} — the crop below assumes it")

# Recentre. The face occupies roughly the top 78% of the frame, so its centre is
# ~8% above the geometric middle; take the largest square that keeps the whole
# head and shift it up by that much. Fractions, not pixels, so this survives a
# different source size.
SIDE = 0.94   # of the frame — trims the JPEG-ringed border, keeps both shoulders
LIFT = 0.06   # of the frame — moves the crop window up, i.e. the face down-centre
side = int(im.width * SIDE)
x0 = (im.width - side) // 2
y0 = max(0, int((im.height - side) / 2 - im.height * LIFT))
crop = im.crop((x0, y0, x0 + side, y0 + side))
print(f"crop        {side}x{side} at ({x0},{y0})  (lifted {int(im.height * LIFT)}px)")


def encode(img, q):
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=q, optimize=True, progressive=False,
             subsampling=1)  # 4:2:2 — 4:2:0 smears the skin/kaftan edge at 46px
    raw = buf.getvalue()
    return raw, base64.b64encode(raw).decode("ascii")


# 144 is the DPR-3 ceiling; below it the disc is resampled up and softens.
print("\n  size  quality      jpeg     base64")
best = None
for size in (144, 128, 112):
    small = crop.resize((size, size), Image.LANCZOS)
    for q in (86, 80, 76, 72):
        raw_c, b64_c = encode(small, q)
        fits = len(b64_c) <= BUDGET
        print(f"  {size:>4}  {q:>7}  {len(raw_c):>8,}  {len(b64_c):>9,}  {'ok' if fits else ''}")
        # Largest image that fits, and among those the highest quality.
        if fits and (best is None or (size, q) > best[0]):
            best = ((size, q), raw_c, b64_c)

if best is None:
    sys.exit(f"nothing fits {BUDGET:,} — drop below 112px or quality 72")
(size, q), raw, b64 = best
print(f"\nchosen      {size}x{size} q{q}  {len(raw):,} bytes  -> {len(b64):,} base64"
      f"  ({BUDGET - len(b64):,} under budget)")

(Path(__file__).resolve().parent / "portrait_preview.jpg").write_bytes(raw)
out = Path(__file__).resolve().parent / "portrait.b64.txt"
out.write_text("data:image/jpeg;base64," + b64, encoding="ascii")
print(f"wrote       {out}  (paste into --portrait)")
print(f"            portrait_preview.jpg  (judge THIS at 46px, not the source)")
