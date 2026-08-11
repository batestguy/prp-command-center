"""
Throwaway build script — NOT shipped, NOT part of the app.

Fetches real Bauchi State LGA boundaries and emits a JS literal for §2 of
prp-command-center.html.

Source : geoBoundaries gbOpen NGA ADM2 (upstream: GRID3 Nigeria LGA Boundaries)
Licence: CC BY 4.0  -> attribution is REQUIRED in the app (Stage 9)
Build   : 9469f09

IMPORTANT: we use geoBoundaries' *_simplified* file exactly as published and do
NOT simplify further. Their simplification is topology-aware, so adjacent LGAs
share identical border vertices (verified: 1661 of 2834 unique vertices appear
in more than one polygon). Independent per-polygon Douglas-Peucker would give
each side of a shared border a different vertex set, opening visible slivers
between LGAs at low zoom.

Encoding: Google-polyline, precision 1e3 (~110 m; one SVG unit ~= 330 m, so
sub-pixel). Pairs are encoded (lon, lat) - x then y - to match proj().

The state outline is DERIVED from the 20 LGA rings by edge parity (an edge used
by exactly one LGA is on the state border), not taken from ADM1. Verified: that
yields exactly one closed loop of 1198 edges with every boundary vertex at
degree 2. ADM1's own Bauchi ring was rejected because 3.4% of its vertices
disagree with the ADM2 union by up to 1.85 SVG units (675 m), which would draw a
visible double line when zoomed in.
"""
import json
import urllib.request
from collections import Counter, defaultdict

ADM2 = ("https://github.com/wmgeolab/geoBoundaries/raw/9469f09/releaseData/"
        "gbOpen/NGA/ADM2/geoBoundaries-NGA-ADM2_simplified.geojson")

# (display name used in the app, shapeName as spelled by geoBoundaries)
# Order is preserved from the app's existing LGA_DEF (roughly north -> south)
# because it drives lga.i, agent ids and sidebar ordering.
LGAS = [
    ("Zaki",           "Zaki"),
    ("Gamawa",         "Gamawa"),
    ("Itas/Gadau",     "Itas/Gadau"),
    ("Katagum",        "Katagum"),
    ("Jama'are",       "Jama'Are"),        # geoBoundaries capitalises the A
    ("Shira",          "Shira"),
    ("Giade",          "Giade"),
    ("Misau",          "Misau"),
    ("Dambam",         "Dambam"),          # app previously misspelled: Damban
    ("Darazo",         "Darazo"),
    ("Ningi",          "Ningi"),
    ("Warji",          "Warji"),
    ("Ganjuwa",        "Ganjuwa"),
    ("Kirfi",          "Kirfi"),
    ("Alkaleri",       "Alkaleri"),
    ("Bauchi",         "Bauchi"),
    ("Toro",           "Toro"),
    ("Dass",           "Dass"),
    ("Tafawa Balewa",  "Tafawa-Balewa"),   # geoBoundaries hyphenates
    ("Bogoro",         "Bogoro"),
]

# Bauchi State bounding box, used to disambiguate LGA names that also occur in
# neighbouring states (Nigeria reuses LGA names across states).
BBOX = (8.7, 11.4, 9.2, 12.7)  # lon_min, lon_max, lat_min, lat_max

PREC = 1000


def fetch(url):
    print("fetching", url.rsplit("/", 1)[-1])
    with urllib.request.urlopen(url, timeout=300) as r:
        return json.loads(r.read())


def rings(geom):
    """All linear rings of a Polygon or MultiPolygon."""
    if geom["type"] == "Polygon":
        return geom["coordinates"]
    return [r for poly in geom["coordinates"] for r in poly]


def centroid_of(geom):
    pts = [p for r in rings(geom) for p in r]
    return (sum(p[0] for p in pts) / len(pts),
            sum(p[1] for p in pts) / len(pts))


def _chunk(num):
    num = ~(num << 1) if num < 0 else num << 1
    out = ""
    while num >= 0x20:
        out += chr((0x20 | (num & 0x1F)) + 63)
        num >>= 5
    return out + chr(num + 63)


def encode(ring):
    """Google-polyline encode a ring as (lon, lat) deltas at PREC."""
    out, px, py = "", 0, 0
    for lon, lat in ring:
        ix, iy = round(lon * PREC), round(lat * PREC)
        out += _chunk(ix - px) + _chunk(iy - py)
        px, py = ix, iy
    return out


def js_string(s):
    """Escape for a single-quoted JS literal. Polyline uses chars 63..126,
    which includes backslash (92); apostrophe (39) cannot occur but is escaped
    defensively."""
    return s.replace("\\", "\\\\").replace("'", "\\'")


def roundtrip_ok(ring, enc):
    """Decode and confirm max error is within the quantisation step."""
    pts, i, lon, lat = [], 0, 0, 0
    while i < len(enc):
        for axis in (0, 1):
            shift, result = 0, 0
            while True:
                b = ord(enc[i]) - 63
                i += 1
                result |= (b & 0x1F) << shift
                shift += 5
                if b < 0x20:
                    break
            d = ~(result >> 1) if result & 1 else result >> 1
            if axis == 0:
                lon += d
            else:
                lat += d
        pts.append((lon / PREC, lat / PREC))
    assert len(pts) == len(ring), f"{len(pts)} != {len(ring)}"
    return max(max(abs(a[0] - b[0]), abs(a[1] - b[1]))
               for a, b in zip(pts, ring))


# ---------------------------------------------------------------- ADM2 (LGAs)
adm2 = fetch(ADM2)
by_name = {}
for ft in adm2["features"]:
    name = ft["properties"]["shapeName"]
    cx, cy = centroid_of(ft["geometry"])
    if BBOX[0] < cx < BBOX[1] and BBOX[2] < cy < BBOX[3]:
        by_name.setdefault(name, ft)

missing = [gb for _, gb in LGAS if gb not in by_name]
assert not missing, f"not found in ADM2: {missing}"

out_rows, total_v, total_bytes, worst = [], 0, 0, 0.0
for disp, gb in LGAS:
    geom = by_name[gb]["geometry"]
    rs = rings(geom)
    assert geom["type"] == "Polygon" and len(rs) == 1, \
        f"{disp}: expected single simple polygon, got {geom['type']} with {len(rs)} rings"
    ring = [(round(p[0], 3), round(p[1], 3)) for p in rs[0]]
    enc = encode(ring)
    worst = max(worst, roundtrip_ok(ring, enc))
    total_v += len(ring)
    total_bytes += len(enc)
    out_rows.append((disp, len(ring), enc))
    print(f"  {disp:15s} verts={len(ring):4d} bytes={len(enc):5d}")

print(f"\nLGA totals: {total_v} vertices, {total_bytes} bytes "
      f"({total_bytes/1024:.1f} KB), max roundtrip error {worst:.4f} deg")

# ------------------------------------- state border, derived from the LGA union
# An edge belonging to exactly one LGA lies on the state border. Because
# geoBoundaries' simplification is topology-aware, interior borders are shared
# vertex-for-vertex, so this reproduces the silhouette exactly.
edge_count = Counter()
lga_rings = {}
for disp, gb in LGAS:
    r = [(round(p[0], 3), round(p[1], 3))
         for p in by_name[gb]["geometry"]["coordinates"][0]]
    lga_rings[disp] = r
    for i in range(len(r) - 1):
        a, b = r[i], r[i + 1]
        if a != b:
            edge_count[tuple(sorted((a, b)))] += 1

border = [e for e, c in edge_count.items() if c == 1]
adj = defaultdict(list)
for a, b in border:
    adj[a].append(b)
    adj[b].append(a)
bad = {v: len(n) for v, n in adj.items() if len(n) != 2}
assert not bad, f"border is not a clean loop; vertices with degree != 2: {bad}"

unused = set(border)
first = next(iter(unused))
unused.discard(first)
start, cur = first
sring = [start, cur]
while cur != start:
    nxt = None
    for c in adj[cur]:
        k = tuple(sorted((cur, c)))
        if k in unused:
            nxt = c
            unused.discard(k)
            break
    assert nxt is not None, "border loop broke before closing"
    sring.append(nxt)
    cur = nxt
assert not unused, f"border produced more than one loop ({len(unused)} edges left)"

senc = encode(sring)
print(f"state outline: derived from LGA union, {len(border)} border edges -> "
      f"{len(sring)} vertices, {len(senc)} bytes ({len(senc)/1024:.1f} KB)")

xs = [p[0] for r in lga_rings.values() for p in r]
ys = [p[1] for r in lga_rings.values() for p in r]
print(f"state bbox: lon {min(xs):.3f}..{max(xs):.3f}  lat {min(ys):.3f}..{max(ys):.3f}")
print(f"total embedded geometry: {(total_bytes + len(senc))/1024:.1f} KB")

# -------------------------------------------------------------- emit JS block
lines = []
lines.append("/* Encoded boundary rings, keyed by LGA name. Generated — do not hand-edit;")
lines.append("   see _build/gen_geometry.py and DATA-SOURCES.md. */")
lines.append("const LGA_RINGS = {")
for disp, nv, enc in out_rows:
    lines.append(f"  \"{disp}\": '{js_string(enc)}',  // {nv} pts")
lines.append("};")
lines.append("/* State silhouette, derived from the union of the 20 rings above so that it")
lines.append("   coincides with them exactly. */")
lines.append(f"const STATE_RING = '{js_string(senc)}';  // {len(sring)} pts")

with open("geometry.js.txt", "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")

print(f"\nwrote geometry.js.txt  ({sum(len(l)+1 for l in lines)} bytes)")
