// Throwaway: validate §2 geometry outside a browser.
const fs = require("fs");
const src = fs.readFileSync("../prp-command-center.html", "utf8");

const i2 = src.indexOf("   2. GEOGRAPHY");
const s2 = src.lastIndexOf("/* ====", i2);
const i3 = src.indexOf("   3. MOCK DATA");
const e2 = src.lastIndexOf("/* ====", i3);
const sec2 = src.slice(s2, e2);

// §1 helpers the section depends on (behaviourally equivalent for this test)
const prelude = `
const clamp = (v,a,b) => v < a ? a : v > b ? b : v;
function mulberry32(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0;
  let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
`;
const mod = eval(prelude + sec2 + "\n;({LGA_DEF,CELLS,OUTLINE,W,H,inPoly,distToEdge,polyArea,polyCentroid,bbox,interiorGrid,poleOf,spread,RINGS_LL})");

let fail = 0;
const ck = (ok, msg) => { console.log((ok ? "  ok   " : "  FAIL ") + msg); if (!ok) fail++; };

console.log("geometry");
ck(mod.LGA_DEF.length === 20, `20 LGAs defined (${mod.LGA_DEF.length})`);
ck(mod.CELLS.length === 20, `20 projected cells (${mod.CELLS.length})`);
ck(mod.CELLS.every(c => c.length > 50), "every cell has >50 vertices");
ck(mod.OUTLINE.length > 1000, `state outline ${mod.OUTLINE.length} vertices`);
const totalV = mod.CELLS.reduce((s, c) => s + c.length, 0);
ck(totalV === 4528, `4528 total vertices (${totalV})`);
console.log(`  info  viewBox ${mod.W.toFixed(1)} x ${mod.H}, aspect ${(mod.W/mod.H).toFixed(3)}`);

// every cell must sit inside the state outline's bbox
const ob = mod.bbox(mod.OUTLINE);
ck(mod.CELLS.every(c => { const b = mod.bbox(c);
  return b.x >= ob.x - 0.5 && b.X <= ob.X + 0.5 && b.y >= ob.y - 0.5 && b.Y <= ob.Y + 0.5; }),
  "every LGA lies within the state bounds");

console.log("\nlabel anchors (pole of inaccessibility vs area centroid)");
let centroidOutside = 0;
const t0 = Date.now();
const grids = mod.CELLS.map((c, i) => mod.interiorGrid(c, 1000 + i * 77));
const gridMs = Date.now() - t0;
mod.CELLS.forEach((c, i) => {
  const name = mod.LGA_DEF[i][0];
  const pole = mod.poleOf(grids[i], c);
  if (!mod.inPoly(mod.polyCentroid(c), c)) centroidOutside++;
  if (!mod.inPoly(pole, c)) { console.log(`  FAIL ${name}: pole outside polygon`); fail++; }
});
ck(true, `all 20 poles inside their polygon`);
console.log(`  info  area centroid falls OUTSIDE the polygon for ${centroidOutside} of 20 LGAs`);
console.log(`  info  interiorGrid for all 20: ${gridMs} ms total`);
// Budget: this runs once during initial script execution, which blocks the
// login screen's first paint, so it needs to stay well under a third of a second.
ck(gridMs < 350, `interior grids built in under 350ms (${gridMs}ms)`);
ck(grids.every(g => g.length >= 60), `every LGA has >=60 interior candidates (min ${Math.min(...grids.map(g=>g.length))})`);

console.log("\nward dot placement");
let stacked = 0, outside = 0, minSep = Infinity;
mod.CELLS.forEach((c, i) => {
  const n = mod.LGA_DEF[i][1].length;   // LGA_DEF is now [name, [wards...], pu]
  const pts = mod.spread(grids[i], n, c);
  if (pts.length !== n) { console.log(`  FAIL ${mod.LGA_DEF[i][0]}: ${pts.length} pts for ${n} wards`); fail++; }
  for (const p of pts) if (!mod.inPoly(p, c)) outside++;
  const seen = new Set(pts.map(p => p.join(",")));
  if (seen.size !== pts.length) { stacked++; console.log(`  FAIL ${mod.LGA_DEF[i][0]}: duplicate dot positions`); fail++; }
  for (let a = 0; a < pts.length; a++) for (let b = a+1; b < pts.length; b++)
    minSep = Math.min(minSep, Math.hypot(pts[a][0]-pts[b][0], pts[a][1]-pts[b][1]));
});
ck(outside === 0, `no ward dot outside its LGA (${outside} bad)`);
ck(stacked === 0, `no LGA with stacked dots (${stacked} bad)`);
ck(minSep > 7, `closest two dots anywhere are ${minSep.toFixed(1)} units apart (dot radius is 7)`);

// determinism (LGA 16 is Toro)
const nToro = mod.LGA_DEF[16][1].length;
const a = mod.spread(mod.interiorGrid(mod.CELLS[16], 1000 + 16*77), nToro, mod.CELLS[16]);
const b = mod.spread(mod.interiorGrid(mod.CELLS[16], 1000 + 16*77), nToro, mod.CELLS[16]);
ck(JSON.stringify(a) === JSON.stringify(b), "placement is deterministic across calls");

console.log("\nward data (stage 2)");
const counts = mod.LGA_DEF.map(d => d[1].length);
const total = counts.reduce((s, n) => s + n, 0);
ck(total === 212, `212 wards in total (${total})`);
ck(counts.every(n => n >= 10 && n <= 12), `every LGA has 10-12 wards (${Math.min(...counts)}-${Math.max(...counts)})`);
const allNames = mod.LGA_DEF.flatMap(d => d[1]);
ck(allNames.every(w => /^[A-Za-z][A-Za-z'./ -]*$/.test(w)),
   "no ward name contains a digit or bracket (stray count fragments)");
ck(mod.LGA_DEF.every(d => new Set(d[1].map(w => w.toLowerCase())).size === d[1].length),
   "no duplicate ward name within an LGA");
ck(mod.LGA_DEF[16][1].length === 11 && mod.LGA_DEF[16][1].includes("Jama'a/Zaranda"),
   "Toro has its 11 verified wards incl. Jama'a/Zaranda (the senator's home ward)");
const pu = mod.LGA_DEF.reduce((s, d) => s + d[2], 0);
console.log(`  info  ${pu} polling units across 20 LGAs`);
ck(mod.LGA_DEF.every(d => d[2] > 0), "every LGA carries a polling-unit count");

console.log(fail ? `\n${fail} CHECK(S) FAILED` : "\nall checks passed");
process.exit(fail ? 1 : 0);
