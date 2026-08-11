"""Throwaway: splice the encoded PRP mark into the --prp-emblem token.

Kept out of the hand-edited path because the blob is ~10 KB on one line. Run
gen_crest.py first; this replaces the __PRP_EMBLEM__ placeholder in :root.

Idempotent-ish and fail-loud, like the other patchers here: it refuses to run
twice, and refuses to run if the placeholder is missing.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
APP = ROOT.parent / "prp-command-center.html"
BLOB = ROOT / "crest.b64.txt"
PLACEHOLDER = "__PRP_EMBLEM__"

html = APP.read_text(encoding="utf-8")
uri = BLOB.read_text(encoding="ascii").strip()

if not uri.startswith("data:image/png;base64,"):
    sys.exit(f"{BLOB.name} is not a png data URI — rerun gen_crest.py")
if PLACEHOLDER not in html:
    sys.exit(f"no {PLACEHOLDER} in {APP.name} — already patched?")
if html.count(PLACEHOLDER) != 1:
    sys.exit(f"expected 1 {PLACEHOLDER}, found {html.count(PLACEHOLDER)}")

before = len(html)
html = html.replace(PLACEHOLDER, uri)
APP.write_text(html, encoding="utf-8")

# The blob must exist exactly once: crest and watermark share it via the token.
occurrences = html.count(uri)
print(f"patched     {APP.name}  {before:,} -> {len(html):,} bytes  (+{len(html) - before:,})")
print(f"uri length  {len(uri):,}")
print(f"occurrences {occurrences}  {'OK — one blob, two uses' if occurrences == 1 else 'DUPLICATED'}")
