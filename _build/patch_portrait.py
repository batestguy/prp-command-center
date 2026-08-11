"""Throwaway: splice the encoded portrait into the --portrait token.

Kept out of the hand-edited path because the blob is ~9 KB on one line. Run
gen_portrait.py first; this replaces the __PORTRAIT__ placeholder in :root.

Same fail-loud contract as patch_crest.py: it refuses to run twice, and refuses
to run if the placeholder is missing.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
APP = ROOT.parent / "prp-command-center.html"
BLOB = ROOT / "portrait.b64.txt"
PLACEHOLDER = "__PORTRAIT__"
PREFIX = "data:image/jpeg;base64,"

html = APP.read_text(encoding="utf-8")
uri = BLOB.read_text(encoding="ascii").strip()

if not uri.startswith(PREFIX):
    sys.exit(f"{BLOB.name} is not a jpeg data URI — rerun gen_portrait.py")
if PLACEHOLDER not in html:
    sys.exit(f"no {PLACEHOLDER} in {APP.name} — already patched?")
if html.count(PLACEHOLDER) != 1:
    sys.exit(f"expected 1 {PLACEHOLDER}, found {html.count(PLACEHOLDER)}")

# The token already carries the data: prefix in the HTML, so splice the payload
# only. Keeping the prefix visible in the source is what lets a reader see the
# format without decoding 9 KB of base64.
payload = uri[len(PREFIX):]
before = len(html)
html = html.replace(PLACEHOLDER, payload)
APP.write_text(html, encoding="utf-8")

occurrences = html.count(payload)
print(f"patched     {APP.name}  {before:,} -> {len(html):,} bytes  (+{len(html) - before:,})")
print(f"payload     {len(payload):,} base64 chars")
print(f"occurrences {occurrences}  {'OK — one blob, one use' if occurrences == 1 else 'DUPLICATED'}")
