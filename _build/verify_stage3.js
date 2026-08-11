// Throwaway: prove Stage 3 is a no-op.
//
// Stage 3 moved ~35 hardcoded colours behind tokens. The whole point is that
// nothing renders differently, so a diff of the source proves nothing — what has
// to be proved is that each migrated site still RESOLVES to the byte it had
// before. So: parse the sheet, expand var() chains, and compare every migrated
// declaration against a table of the literals as they stood at end of Stage 2.
//
// EXPECTED[] below is the "before" snapshot. It is transcribed from the Stage 2
// file and must not be regenerated from the current file, or the test becomes a
// tautology that passes no matter what the refactor broke.
const fs = require("fs");
const src = fs.readFileSync("../prp-command-center.html", "utf8");

let fail = 0;
const ck = (ok, msg) => { console.log((ok ? "  ok   " : "  FAIL ") + msg); if (!ok) fail++; };

const css = src.slice(src.indexOf("<style>") + 7, src.indexOf("</style>"));

/* ---------- a deliberately small CSS reader ----------
   Only needs to survive this one stylesheet: flat rules plus two @media blocks
   and two @keyframes. Strip comments, drop at-rule wrappers, keep selector{decls}. */
const flat = css.replace(/\/\*[\s\S]*?\*\//g, "")
                .replace(/@media[^{]*\{/g, "").replace(/@keyframes[^{]*\{/g, "");
const rules = [];
for (const m of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  rules.push({ sel: m[1].trim().replace(/\s+/g, " "), decls: m[2] });
}
ck(rules.length > 60, `parsed ${rules.length} CSS rules`);

const decl = (sel, prop) => {
  const r = rules.find(r => r.sel === sel);
  if (!r) return null;
  // last wins, and only match the property at a declaration boundary
  const hits = [...r.decls.matchAll(new RegExp(`(?:^|;)\\s*${prop}\\s*:([^;]*)`, "g"))];
  return hits.length ? hits[hits.length - 1][1].trim() : null;
};

/* ---------- token table + var() expansion ---------- */
const root = rules.find(r => r.sel === ":root");
ck(!!root, "found :root");
const TOK = {};
for (const m of root.decls.matchAll(/(--[\w-]+)\s*:([^;]*)/g)) TOK[m[1]] = m[2].trim();
console.log(`  info  ${Object.keys(TOK).length} tokens defined in :root`);

// Not every custom property is a theme token: #map carries --k, the live zoom
// scale that applyView() rewrites on each frame. Collect declarations from every
// rule so the dangling-reference check knows about element-scoped ones too, but
// resolve values from :root only — --k has no fixed value to resolve to.
const DECLARED = new Set(Object.keys(TOK));
rules.forEach(r => { for (const m of r.decls.matchAll(/(--[\w-]+)\s*:/g)) DECLARED.add(m[1]); });

const missing = new Set();
function expand(v, depth = 0) {
  if (depth > 12) throw new Error("var() cycle in " + v);
  if (!/var\(/.test(v)) return v;
  const out = v.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_, name) => {
    if (!(name in TOK)) {
      if (!DECLARED.has(name)) missing.add(name);
      return "UNRESOLVED";       // declared elsewhere; nothing to substitute here
    }
    return TOK[name];
  });
  return expand(out, depth + 1);
}

/* ---------- normalise so #2ecc71 and rgb(46,204,113) compare equal ---------- */
const hex2rgb = h => {
  h = h.slice(1);
  if (h.length === 3) h = [...h].map(c => c + c).join("");
  const n = parseInt(h.slice(0, 6), 16);
  return `rgb(${n >> 16 & 255},${n >> 8 & 255},${n & 255})`;
};
const norm = s => expand(s)
  .toLowerCase()
  .replace(/#[0-9a-f]{3,8}\b/g, hex2rgb)
  .replace(/\brgba?\(([^)]*)\)/g, (_, a) => {
    const p = a.split(",").map(x => x.trim().replace(/^0\./, "."));
    // rgb(r,g,b) and rgba(r,g,b,1) are the same paint
    if (p.length === 4 && (p[3] === "1" || p[3] === "1.0")) p.pop();
    return (p.length === 4 ? "rgba(" : "rgb(") + p.join(",") + ")";
  })
  .replace(/\s+/g, "").replace(/;$/, "");

/* ---------- the "before" snapshot (end of Stage 2) ---------- */
const EXPECTED = [
  ["::-webkit-scrollbar-thumb", "background", "#243040"],
  ["#login", "background", "radial-gradient(900px 500px at 50% 20%, rgba(230,57,70,.14), transparent 65%), linear-gradient(180deg,#080c13,#05070b)"],
  [".login-card", "background", "linear-gradient(180deg,#111a24,#0c131c)"],
  [".crest", "background", "linear-gradient(145deg,#e63946,#8f1f28)"],
  [".crest", "box-shadow", "0 0 0 1px rgba(255,255,255,.12),0 10px 30px rgba(230,57,70,.35)"],
  [".motto", "color", "#ffd9dc"],
  [".field input", "background", "#0a1017"],
  [".field input:focus", "box-shadow", "0 0 0 3px rgba(230,57,70,.15)"],
  [".btn-primary", "background", "linear-gradient(180deg,#ef4a56,#c92b38)"],
  [".btn-primary", "color", "#fff"],
  [".btn-primary", "box-shadow", "0 8px 22px rgba(230,57,70,.3)"],
  ["header", "background", "linear-gradient(180deg,#101822,#0b111a)"],
  [".live-dot", "box-shadow", "0 0 0 0 rgba(46,204,113,.6)"],
  [".icon-btn.danger:hover", "color", "#fff"],
  [".search-box", "background", "#0a1017"],
  ['.f-chip[aria-pressed="true"]', "color", "#fff"],
  ['.f-chip.g[aria-pressed="true"]', "color", "#2ecc71"],
  ['.f-chip.y[aria-pressed="true"]', "color", "#f1c40f"],
  ['.f-chip.r[aria-pressed="true"]', "color", "#e63946"],
  ['.f-chip.u[aria-pressed="true"]', "background", "rgba(74,168,255,.14)"],
  [".dot.green", "box-shadow", "0 0 8px rgba(46,204,113,.6)"],
  [".dot.yellow", "box-shadow", "0 0 8px rgba(241,196,15,.55)"],
  [".dot.red", "box-shadow", "0 0 9px rgba(230,57,70,.7)"],
  [".lga-crit", "color", "#e63946"],
  [".lga-crit.zero", "background", "rgba(255,255,255,.05)"],
  [".paybar", "background", "#1b2431"],
  [".unpaid", "background", "#3a4657"],
  [".sel-ring", "stroke", "#fff"],
  [".lga-label", "fill", "#dfe8f2"],
  [".lga-label", "stroke", "rgba(0,0,0,.65)"],
  [".lga-sub", "fill", "#9fb0c4"],
  [".ward-dot circle.core", "stroke", "#050810"],
  [".ward-tag", "fill", "#c3d0de"],
  [".ward-tag", "stroke", "rgba(3,6,10,.8)"],
  [".ward-dot:hover circle.core", "stroke", "#fff"],
  [".state-outline", "stroke", "rgba(255,255,255,.22)"],   // was a JS setAttribute
  [".state-outline", "fill", "none"],
  ["#legend", "background", "rgba(10,15,22,.82)"],
  [".tooltip", "background", "#0c1420"],
  [".mini-bar", "background", "#1b2431"],
  [".stack", "background", "#1b2431"],
  [".watch-item:hover", "background", "#16121a"],
  [".watch-item .ag", "color", "#e63946"],
  [".feed-item", "border-bottom", "1px solid rgba(255,255,255,.04)"],
  ["#scrim", "background", "rgba(4,7,11,.72)"],
  [".modal", "background", "linear-gradient(180deg,#131c27,#0d141d)"],
  [".avatar", "color", "#08101a"],
  [".pill.green", "color", "#2ecc71"],
  [".pill.yellow", "color", "#f1c40f"],
  [".pill.red", "color", "#e63946"],
  [".mg-cell", "background", "#0f1721"],
  [".timer.live", "color", "#2ecc71"],
  [".timer.live", "text-shadow", "0 0 24px rgba(46,204,113,.35)"],
  ["#startCall", "background", "linear-gradient(180deg,#33d97a,#1fa85c)"],
  ["#startCall", "color", "#04140b"],
  ["#endCall", "background", "linear-gradient(180deg,#ef4a56,#c92b38)"],
  ["#endCall", "color", "#fff"],
  [".hist-row", "border-bottom", "1px solid rgba(255,255,255,.05)"],
  [".btn-ghost:hover", "background", "#1d2836"],
  [".toast", "background", "#141019"],
  [".toast", "border", "1px solid rgba(230,57,70,.45)"],
];

/* The table above snapshots the DARK palette. Stage 4 flips the theme, so every
   one of those values changes on purpose. Detect that and skip the comparison
   rather than deleting the table: it is the only surviving record that Stage 3
   was a genuine no-op, and regenerating it against the current file would turn
   it into a tautology. The structural checks below hold in both eras and are
   what actually guards the token architecture. */
const DARK = TOK["--bg"] === "#070a10";
let bad = 0;
if (!DARK) {
  console.log("\n  skip  value comparison — :root no longer holds the dark palette.");
  console.log("        This table proves Stage 3's no-op against the DARK values and");
  console.log("        is kept as a record, not regenerated. Contrast for the current");
  console.log("        palette is verify_stage4.js's job. Structural checks still run.");
} else {
  console.log(`\nresolved value vs the Stage 2 literal (${EXPECTED.length} sites)`);
  for (const [sel, prop, want] of EXPECTED) {
    const got = decl(sel, prop);
    if (got === null) { console.log(`  FAIL ${sel} { ${prop} } — declaration not found`); bad++; continue; }
    if (norm(got) !== norm(want)) {
      console.log(`  FAIL ${sel} { ${prop} }\n         want ${norm(want)}\n         got  ${norm(got)}`);
      bad++;
    }
  }
  ck(bad === 0, `every migrated declaration resolves to its pre-refactor value (${bad} drifted)`);
}

/* ---------- structural checks ---------- */
// 1. every var() in the sheet points at a token that exists
rules.forEach(r => { try { norm(r.decls); } catch (e) { ck(false, `${r.sel}: ${e.message}`); } });
ck(missing.size === 0, `no dangling var() reference (${[...missing].join(", ") || "none"})`);

// 2. no colour literal survives outside :root — that is what makes Stage 4 a
//    one-block edit rather than another scavenger hunt
const strays = [];
rules.filter(r => r.sel !== ":root").forEach(r => {
  for (const m of r.decls.matchAll(/#[0-9a-f]{3,8}\b|\brgba?\([^)]*\)/gi)) {
    if (/^rgba?\(\s*var\(/i.test(m[0])) continue;   // rgba(var(--x),.4) is tokenised
    strays.push(`${r.sel} -> ${m[0]}`);
  }
});
ck(strays.length === 0, `no colour literal outside :root (${strays.length})`);
strays.forEach(s => console.log("         " + s));

// 3. the JS twin of the triad still agrees with the CSS tokens
const js = src.slice(src.indexOf("<script>"));
const grab = n => { const m = js.match(new RegExp(`const ${n}\\s*=\\s*\\{([^}]*)\\}`)); return m && m[1]; };
const COLOR = grab("COLOR"), INK = grab("INK");
ck(!!COLOR && !!INK, "both COLOR and INK are defined in JS");
["green", "yellow", "red"].forEach(k => {
  const hex = COLOR.match(new RegExp(`${k}\\s*:\\s*"(#[0-9a-f]{6})"`, "i"));
  const ink = INK.match(new RegExp(`${k}\\s*:\\s*"(#[0-9a-f]{6})"`, "i"));
  ck(hex && norm(hex[1]) === norm(`rgb(${TOK["--" + k + "-rgb"]})`),
     `COLOR.${k} matches --${k}-rgb`);
  // INK tracks --*-ink, NOT COLOR. They happened to be equal on the dark theme;
  // asserting that would now fail for the right reason, so assert the real rule.
  ck(ink && norm(ink[1]) === norm(TOK["--" + k + "-ink"]), `INK.${k} matches --${k}-ink`);
});

// 4. text writes go through INK, paint writes through COLOR
ck(!/style="color:\$\{COLOR\[/.test(js), "no text colour is written from COLOR (must use INK)");
ck(/setAttribute\("fill", COLOR\[/.test(js), "SVG fills still come from COLOR");
ck(!/outlinePath\.setAttribute\("stroke"/.test(js), "state outline stroke moved out of JS into CSS");

console.log(fail ? `\n${fail} CHECK(S) FAILED` : "\nall checks passed");
process.exit(fail ? 1 : 0);
