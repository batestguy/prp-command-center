"""Throwaway: turn the campaign-supplied PRP.jpg into an embeddable blob.

Nothing here ships. It reads ../PRP.jpg (a source asset that stays in the folder
and is NOT part of the app) and prints a base64 PNG data URI for the --watermark
token in :root.

Two defects in the source make a raw drop-in impossible, and this fixes both:

  1. JPEG has no alpha. The area outside the roundel is opaque white, so at
     opacity:.07 the watermark would paint a pale SQUARE rather than an emblem.
     The mark is a centred circle in a 1400x1400 square with pure-white corners,
     so a circular alpha mask is exact, not an approximation.
  2. 156 KB against a 95 KB app, and base64 inflates by a further ~33%.

Fail loud, like the other generators here: if the source is not the square we
measured, stop rather than silently masking the wrong region.
"""

import base64
import io
import sys
from pathlib import Path

from PIL import Image, ImageDraw

SRC = Path(__file__).resolve().parent.parent / "PRP.jpg"
OUT_SIZE = 320
BUDGET = 14 * 1024  # base64 bytes; see the plan

im = Image.open(SRC).convert("RGB")
if im.width != im.height:
    sys.exit(f"expected a square source, got {im.size} — mask would be wrong")
print(f"source      {SRC.name}  {im.width}x{im.height}  {SRC.stat().st_size:,} bytes")

# Bounding box of everything that is not near-white. JPEG ringing means the
# background is not exactly 255, hence the threshold rather than == 255.
grey = im.convert("L")
mask_ink = grey.point(lambda p: 255 if p < 240 else 0)
bbox = mask_ink.getbbox()
if bbox is None:
    sys.exit("no non-white pixels found — is this the right image?")
x0, y0, x1, y1 = bbox
print(f"ink bbox    {bbox}  -> {x1 - x0}x{y1 - y0}")

# The roundel is centred; take the tightest square that contains the ink.
# Width and height of the ink bbox disagree by ~1% (JPEG ringing on the arced
# text), so average them: max/2 leaves a white crescent inside the mask rim,
# min/2 clips the outer black circle at top and bottom.
cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
r = ((x1 - x0) + (y1 - y0)) / 4
print(f"roundel     centre ({cx:.1f},{cy:.1f})  radius {r:.1f}")

side = int(r * 2)
crop = im.crop((int(cx - r), int(cy - r), int(cx - r) + side, int(cy - r) + side))
crop = crop.resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS)

# Circular alpha mask, drawn at 4x and downsampled so the rim is antialiased.
S = 4
alpha = Image.new("L", (OUT_SIZE * S, OUT_SIZE * S), 0)
ImageDraw.Draw(alpha).ellipse((0, 0, OUT_SIZE * S - 1, OUT_SIZE * S - 1), fill=255)
crop.putalpha(alpha.resize((OUT_SIZE, OUT_SIZE), Image.LANCZOS))


def encode(img, **kw):
    buf = io.BytesIO()
    img.save(buf, "PNG", optimize=True, **kw)
    raw = buf.getvalue()
    return raw, base64.b64encode(raw).decode("ascii")


# The mark is four flat colours plus antialiasing, so an adaptive palette is
# near-lossless. Sweep rather than guess: the crest renders this OPAQUE at 60px,
# so it is the crest, not the 7%-opacity watermark, that sets the quality floor.
print("\n  size  colours    png      base64")
best = None
for size in (320, 288, 256, 224):
    for colours in (64, 32, 16):
        img = crop.resize((size, size), Image.LANCZOS) if size != OUT_SIZE else crop
        raw_c, b64_c = encode(img.quantize(colors=colours, method=Image.FASTOCTREE))
        fits = len(b64_c) <= BUDGET
        print(f"  {size:>4}  {colours:>7}  {len(raw_c):>7,}  {len(b64_c):>9,}  {'ok' if fits else ''}")
        # Largest image that fits, and among those the richest palette.
        if fits and (best is None or (size, colours) > best[0]):
            best = ((size, colours), raw_c, b64_c)

if best is None:
    sys.exit(f"nothing fits {BUDGET:,} — drop OUT_SIZE below 224")
(size, colours), raw, b64 = best
print(f"\nchosen      {size}x{size} palette-{colours}  {len(raw):,} bytes  -> {len(b64):,} base64"
      f"  ({BUDGET - len(b64):,} under budget)")

out = Path(__file__).resolve().parent / "crest.b64.txt"
out.write_text("data:image/png;base64," + b64, encoding="ascii")
print(f"wrote       {out}  (paste into --watermark)")
