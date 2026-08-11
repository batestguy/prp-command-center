/* ============================================================
   2. GEOGRAPHY — the real Bauchi State, not a schematic.

   The 20 LGA polygons are GRID3 Nigeria's operational Local
   Government Area boundaries, published via geoBoundaries
   (gbOpen NGA ADM2, build 9469f09) under CC BY 4.0. That licence
   requires attribution: the credit line in the map footer is a
   legal obligation, not decoration — do not remove it.

   Each ring is Google-polyline encoded as (lon, lat) pairs at 1e3
   precision: ~110 m, against ~330 m per user unit, so quantisation
   is sub-pixel and the decode is lossless at 3 decimals.

   DO NOT re-simplify these rings. geoBoundaries simplified them
   topologically, so adjacent LGAs share border vertices exactly
   (1661 of 2834 unique vertices belong to more than one polygon).
   Simplifying each polygon independently would give the two sides
   of a shared border different vertex sets and open visible
   slivers between LGAs when zoomed in.

   Ward boundaries are deliberately absent: no ADM3 level exists
   for Nigeria and INEC ward geometry is not public. Ward dots are
   therefore indicative positions scattered inside a real LGA
   outline — real boundaries, real ward names, synthetic placement.
   The map footer says so.
   ============================================================ */

/*__GEOMETRY_DATA__*/

/* Polyline decode. Mirrors the encoder in _build/gen_geometry.py. */
function decodePoly(s){
  const pts = [];
  let i = 0, x = 0, y = 0;
  while (i < s.length){
    let r = 0, sh = 0, b;
    do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
    x += (r & 1) ? ~(r >> 1) : (r >> 1);
    r = 0; sh = 0;
    do { b = s.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
    y += (r & 1) ? ~(r >> 1) : (r >> 1);
    pts.push([x / 1000, y / 1000]);
  }
  return pts;
}

/* name, ward count. Order drives lga.i, agent ids and sidebar order; it runs
   roughly north to south. "Dambam" was misspelled "Damban" before the real
   boundary data forced the correction. */
const LGA_DEF = [
  ["Zaki", 16], ["Gamawa", 20], ["Itas/Gadau", 15], ["Katagum", 22],
  ["Jama'are", 10], ["Shira", 16], ["Giade", 12], ["Misau", 20],
  ["Dambam", 12], ["Darazo", 16], ["Ningi", 22], ["Warji", 10],
  ["Ganjuwa", 19], ["Kirfi", 12], ["Alkaleri", 15], ["Bauchi", 24],
  ["Toro", 23], ["Dass", 10], ["Tafawa Balewa", 19], ["Bogoro", 10]
];

const RINGS_LL = LGA_DEF.map(d => {
  const enc = LGA_RINGS[d[0]];
  if (!enc) throw new Error("no boundary ring for LGA " + d[0]);
  return decodePoly(enc);
});
const STATE_LL = decodePoly(STATE_RING);

/* Projection -> user units, 1000 tall. Longitude is scaled by cos(mid-latitude)
   so the state is not stretched east-west; at 11°N that is a ~1.8% correction
   the old schematic map skipped. */
const PAD = 30, H = 1000;
let lon0 = Infinity, lon1 = -Infinity, lat0 = Infinity, lat1 = -Infinity;
for (const p of STATE_LL){
  if (p[0] < lon0) lon0 = p[0];
  if (p[0] > lon1) lon1 = p[0];
  if (p[1] < lat0) lat0 = p[1];
  if (p[1] > lat1) lat1 = p[1];
}
const KX = Math.cos((lat0 + lat1) / 2 * Math.PI / 180);
const SCALE = (H - PAD * 2) / (lat1 - lat0);
const W = (lon1 - lon0) * SCALE * KX + PAD * 2;
const proj = (lon, lat) => [PAD + (lon - lon0) * SCALE * KX, PAD + (lat1 - lat) * SCALE];

const CELLS = RINGS_LL.map(r => r.map(p => proj(p[0], p[1])));
const OUTLINE = STATE_LL.map(p => proj(p[0], p[1]));

function polyArea(p){ let a = 0; for (let i=0;i<p.length;i++){ const q=p[(i+1)%p.length]; a += p[i][0]*q[1]-q[0]*p[i][1]; } return a/2; }
function polyCentroid(p){
  let a = 0, x = 0, y = 0;
  for (let i=0;i<p.length;i++){ const q = p[(i+1)%p.length]; const f = p[i][0]*q[1]-q[0]*p[i][1];
    a += f; x += (p[i][0]+q[0])*f; y += (p[i][1]+q[1])*f; }
  a *= 0.5; if (!a) return p[0] || [0,0];
  return [x/(6*a), y/(6*a)];
}
function inPoly(pt, poly){
  let c = false;
  for (let i=0, j=poly.length-1; i<poly.length; j=i++){
    const xi=poly[i][0], yi=poly[i][1], xj=poly[j][0], yj=poly[j][1];
    if ((yi>pt[1]) !== (yj>pt[1]) && pt[0] < (xj-xi)*(pt[1]-yi)/(yj-yi)+xi) c = !c;
  }
  return c;
}
function distToEdge(pt, poly){
  let best = Infinity;
  for (let i=0;i<poly.length;i++){
    const a = poly[i], b = poly[(i+1)%poly.length];
    const dx = b[0]-a[0], dy = b[1]-a[1], L = dx*dx+dy*dy;
    let t = L ? ((pt[0]-a[0])*dx + (pt[1]-a[1])*dy)/L : 0; t = clamp(t,0,1);
    const px = a[0]+t*dx-pt[0], py = a[1]+t*dy-pt[1];
    best = Math.min(best, Math.hypot(px,py));
  }
  return best;
}
function bbox(p){
  let x=Infinity, y=Infinity, X=-Infinity, Y=-Infinity;
  for (const q of p){ if (q[0]<x) x=q[0]; if (q[0]>X) X=q[0]; if (q[1]<y) y=q[1]; if (q[1]>Y) Y=q[1]; }
  return { x, y, X, Y };
}

/* ---- interior sampling -------------------------------------------------
   Real LGA rings carry 105–375 vertices, where the old Voronoi cells had
   about 8. inPoly and distToEdge are both O(vertices), so the previous
   rejection sampler — unbounded retries, one distToEdge per candidate —
   would burn millions of operations per LGA, and when it gave up it pushed
   the area centroid once per unplaced ward: every remaining dot stacked on
   one spot, and for a concave LGA that spot can lie outside the polygon
   altogether.

   Instead, score a fixed jittered grid once per LGA and keep the interior
   cells with their distance to the nearest edge. One bounded pass, and the
   result feeds both ward placement and label anchoring. */
const GRID = 46;
function interiorGrid(poly, seed){
  const bb = bbox(poly), r = mulberry32(seed);
  const w = bb.X - bb.x, h = bb.Y - bb.y;
  const out = [];
  for (let gy = 0; gy < GRID; gy++){
    for (let gx = 0; gx < GRID; gx++){
      const p = [ bb.x + (gx + 0.15 + r() * 0.7) * w / GRID,
                  bb.y + (gy + 0.15 + r() * 0.7) * h / GRID ];
      if (!inPoly(p, poly)) continue;
      out.push({ p, d: distToEdge(p, poly) });
    }
  }
  return out;
}

/* Deepest interior point — an approximate pole of inaccessibility. Used to
   anchor LGA labels, because the area centroid drifts outside concave shapes
   like Toro, Itas/Gadau and Tafawa Balewa and would print the name over a
   neighbour. */
function poleOf(cand, poly){
  let best = null;
  for (const c of cand) if (!best || c.d > best.d) best = c;
  return best ? best.p.slice() : polyCentroid(poly);
}

/* Farthest-point sampling over the interior grid: spreads n ward dots evenly
   and can never stack them. The small d² bias keeps dots off the border. */
function spread(cand, n, poly){
  const fallback = polyCentroid(poly);
  if (!cand.length) return Array.from({ length: n }, () => fallback.slice());
  const pool = cand.map(c => ({ p: c.p, d: c.d, used: false }));
  let seed = pool[0];
  for (const c of pool) if (c.d > seed.d) seed = c;
  seed.used = true;
  const pick = [seed.p.slice()];
  while (pick.length < n){
    let best = null, bestScore = -1;
    for (const c of pool){
      if (c.used) continue;
      let m = Infinity;
      for (const q of pick){
        const dx = q[0] - c.p[0], dy = q[1] - c.p[1], d2 = dx*dx + dy*dy;
        if (d2 < m) m = d2;
      }
      const score = m + c.d * c.d * 0.15;
      if (score > bestScore){ bestScore = score; best = c; }
    }
    if (!best) break;
    best.used = true;
    pick.push(best.p.slice());
  }
  while (pick.length < n) pick.push(fallback.slice());
  return pick;
}
