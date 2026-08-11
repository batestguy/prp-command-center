// Throwaway: Stage 5 — PRP watermark, crests, Nabordo home-ward marker.
//
// Everything here is a failure mode that LOOKS FINE. The watermark renders on
// top of the map instead of behind it and you cannot tell from a screenshot,
// because the SVG has no background. The marker goes into gWards and vanishes
// seven seconds later, after you have stopped looking. The emblem is pasted
// twice and the file quietly grows 10 KB. A data URI keeps a raw '#' and the
// background just... doesn't paint, with no error anywhere.
//
// The one thing this CANNOT check is whether the overlay is clickable — that
// needs a real layout engine. verify_drilldown.js owns it. See the .map-overlay
// check below for why that pairing exists.

const fs = require("fs");
const path = require("path");

const APP = path.join(__dirname, "..", "prp-command-center.html");
const src = fs.readFileSync(APP, "utf8");

let fail = 0;
const ck = (ok, msg, extra) => {
  console.log((ok ? "  ok   " : "  FAIL ") + msg + (extra != null ? "   " + extra : ""));
  if (!ok) fail++;
};
const info = (msg) => console.log("  info " + msg);

// ---------------------------------------------------------------- :root block
const rootM = src.match(/:root\s*\{([\s\S]*?)\n\}/);
if (!rootM) { console.log("  FAIL no :root block"); process.exit(1); }
const root = rootM[1];

// ------------------------------------------------------------------ 1. emblem
const embM = root.match(/--prp-emblem:\s*url\("(data:image\/[^"]+)"\)/);
ck(!!embM, "--prp-emblem exists in :root and is a url(\"data:…\")");
const uri = embM ? embM[1] : null;

if (uri) {
  ck(!/https?:/i.test(uri), "the emblem embeds no http(s) reference");
  // A raw '#' terminates a data: URL. Only bites SVG payloads; PNG base64 has no
  // '#' in its alphabet, so this is a guard for whoever swaps the format later.
  ck(!(uri.startsWith("data:image/svg") && uri.includes("#")),
     "no raw '#' in the data URI (would silently truncate an SVG payload)");

  // ONE blob, TWO uses. The crest and the watermark both go through the token;
  // a second copy means someone inlined it and the next edit will desync them.
  const n = src.split(uri).length - 1;
  ck(n === 1, "the encoded blob appears exactly once (crest + watermark share the token)", n + "×");

  if (uri.startsWith("data:image/png;base64,")) {
    const raw = Buffer.from(uri.slice(22), "base64");
    ck(raw.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
       "the base64 decodes to a real PNG (magic bytes intact)");
    // IHDR: width/height are big-endian u32 at offsets 16 and 20.
    const w = raw.readUInt32BE(16), h = raw.readUInt32BE(20);
    ck(w === h, "the emblem is square, so border-radius:50% crops it exactly", `${w}x${h}`);
    // The circular mask is the whole point: JPEG has no alpha, so an unmasked
    // source paints a pale SQUARE at 7% opacity rather than a roundel. Type 6 is
    // RGBA; type 3 is palette, which only carries transparency if a tRNS chunk
    // came through the quantise step — so check for the chunk, not the type.
    const ctype = raw[25];
    const alpha = ctype === 6 || ctype === 4 || (ctype === 3 && raw.includes(Buffer.from("tRNS")));
    ck(alpha, "it carries transparency (the circular mask survived quantisation)",
       `PNG colourType ${ctype}${ctype === 3 ? " + tRNS" : ""}`);
    info(`emblem ${(raw.length / 1024).toFixed(1)} KB raw → ${(uri.length / 1024).toFixed(1)} KB as a data URI`);
  }
}

ck(/--watermark-opacity:\s*\.?\d/.test(root), "--watermark-opacity is tokenised");

// -------------------------------------------------- 2. stacking, the silent one
const beforeM = src.match(/#mapPanel::before\s*\{([\s\S]*?)\}/);
ck(!!beforeM, "#mapPanel::before exists");
const before = beforeM ? beforeM[1] : "";
ck(/pointer-events:\s*none/.test(before),
   "the watermark is pointer-events:none (or it eats every click on the map)");
ck(/var\(--prp-emblem\)/.test(before), "the watermark paints from the token, not its own copy");

const zOf = (block) => { const m = block && block.match(/z-index:\s*(-?\d+)/); return m ? +m[1] : null; };
const mapM = src.match(/\n#map\{([\s\S]*?)\}/);
const mapCss = mapM ? mapM[1] : "";
const zBefore = zOf(before), zMap = zOf(mapCss);
ck(/position:\s*relative/.test(mapCss), "#map is position:relative");
ck(zBefore !== null && zMap !== null && zMap > zBefore,
   "#map stacks ABOVE the watermark pseudo-element", `::before ${zBefore} < #map ${zMap}`);
// z-index:-1 does not put it behind the map, it puts it behind .panel's own
// background, and it disappears entirely.
ck(zBefore !== -1, "the pseudo-element is not z-index:-1 (that hides it behind .panel)");

// This one exists because Stage 5 broke it. Giving #map a z-index lifted it over
// .map-overlay, which is positioned at z-index:auto — #mapTitle and #legend still
// LOOKED right, because the SVG has no background, but #backBtn stopped taking
// clicks. Nothing in a screenshot showed it; verify_drilldown.js caught it.
const ovM = src.match(/\.map-overlay\{([^}]*)\}/);
const zOv = zOf(ovM ? ovM[1] : "");
ck(zOv !== null && zMap !== null && zOv > zMap,
   ".map-overlay stacks above #map, so #backBtn stays clickable", `#map ${zMap} < .map-overlay ${zOv}`);

// --------------------------------------------------------- 3. Nabordo marker
const markM = src.match(/const homeMark = \(\(\) => \{[\s\S]*?\n\}\)\(\);/);
ck(!!markM, "the homeMark IIFE exists");
const mark = markM ? markM[0] : "";
ck(/gShapes\.appendChild\(g\)/.test(mark), "the marker is appended to gShapes");
// drawWards() does gWards.textContent = "" on every tick. A marker parked there
// survives exactly one simulation cycle and then looks like a rendering bug.
ck(!/gWards/.test(mark), "the string 'gWards' does not appear in its construction");
ck(/findIndex\(l => l\.name === HOME\.lga\)/.test(mark) && /agents\[id\]\.ward === HOME\.ward/.test(mark),
   "it resolves LGA and ward BY NAME, not by a hardcoded index");
ck(/if \(wi < 0\) return null/.test(mark),
   "a renamed ward yields no marker rather than a marker on the wrong village");
ck(/\.home-mark\{[^}]*pointer-events:\s*none/.test(src),
   ".home-mark is pointer-events:none, so it cannot steal a click from Toro");
// Every other piece of map chrome scales by --k; a fixed radius would balloon at
// 6% zoom and vanish at 125%.
ck(/\.home-mark circle\{[^}]*var\(--k\)/.test(src), "the marker sizes itself off --k like the rest of the chrome");
ck(/homeMark\.el\.classList\.toggle\("muted"/.test(src),
   "it mutes with its own LGA instead of floating over muted terrain");

// ------------------------------------------------------------- 4. the crests
ck(!/<div class="crest"[^>]*>\s*PRP\s*</.test(src), "no literal 'PRP' text left inside a .crest");
const crestCount = (src.match(/class="crest"/g) || []).length;
ck(crestCount === 2, "both crest sites are present (login + header)", crestCount);
const labelled = (src.match(/class="crest"[^>]*aria-label="Peoples Redemption Party"/g) || []).length;
ck(labelled === 2, "both carry role=img + an accessible name now the text is gone", labelled + " of 2");
ck(/\.crest\{[^}]*border-radius:50%/.test(src), ".crest is round, matching the roundel");
// Deliberately kept: it is the Stage 4 fix for .crest inheriting --txt. Deleting
// it re-arms that trap the moment a character goes back inside the element.
ck(/\.crest\{[^}]*color:var\(--on-red\)/.test(src), ".crest still declares color (the Stage 4 inherited-ink trap)");

// -------------------------------------------------- 5. the offline constraint
const imgs = src.match(/<img\b[^>]*>/g) || [];
const bad = imgs.filter(t => /src=["'](?!data:)/.test(t));
ck(bad.length === 0, "no <img> with a non-data: src", bad.join(" ") || `${imgs.length} <img> tags, all inline`);
ck(!/url\(["']?https?:/i.test(src), "no CSS url() reaches the network");
// PRP.jpg is named in a comment on the token, which is provenance and should
// stay. What must never appear is a LOAD of it — that would break offline.
ck(!/(?:src=|url\()\s*["']?[^"')]*PRP\.jpg/i.test(src),
   "PRP.jpg is never loaded — it is named only as provenance, and the bytes ship inline");

// ------------------------------------------------------------------- 6. size
const bak = path.join(__dirname, "..", "prp-command-center.stage4.bak");
if (fs.existsSync(bak)) {
  const was = fs.statSync(bak).size, now = fs.statSync(APP).size;
  info(`file ${was.toLocaleString()} → ${now.toLocaleString()} bytes  (+${(now - was).toLocaleString()})`);
} else {
  info(`file ${fs.statSync(APP).size.toLocaleString()} bytes`);
}

console.log(fail ? `\n${fail} check(s) failed` : "\nall checks passed");
process.exit(fail ? 1 : 0);
