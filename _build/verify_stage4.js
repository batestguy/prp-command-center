// Throwaway: prove the light "Bauchi sand" palette actually meets WCAG AA.
//
// Stage 3's harness proved a refactor changed nothing. This one proves a change
// is *correct*, which is a different question and the one that matters here: on
// a dark background the fill triad and the ink triad could hold the same three
// values, and on sand they cannot. Amber on sand is the pair that fails quietly
// — it looks fine and measures 3.2:1 — so "I looked at it" is not a test.
//
// Implements sRGB relative luminance per WCAG 2.1 and composites alpha chips
// against the surface they actually sit on, because --green-soft is not a colour
// until you know what is behind it.
const fs = require("fs");
const src = fs.readFileSync("../prp-command-center.html", "utf8");

let fail = 0;
const ck = (ok, msg) => { console.log((ok ? "  ok   " : "  FAIL ") + msg); if (!ok) fail++; };

const css = src.slice(src.indexOf("<style>") + 7, src.indexOf("</style>"));
const flat = css.replace(/\/\*[\s\S]*?\*\//g, "")
                .replace(/@media[^{]*\{/g, "").replace(/@keyframes[^{]*\{/g, "");
const rules = [];
for (const m of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  rules.push({ sel: m[1].trim().replace(/\s+/g, " "), decls: m[2] });
}
const root = rules.find(r => r.sel === ":root");
const TOK = {};
for (const m of root.decls.matchAll(/(--[\w-]+)\s*:([^;]*)/g)) TOK[m[1]] = m[2].trim();

function expand(v, depth = 0) {
  if (depth > 12 || !/var\(/.test(v)) return v;
  return expand(v.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_, n) => n in TOK ? TOK[n] : "?"), depth + 1);
}

/* ---------- colour maths ---------- */
// Returns [r,g,b,a]. Understands #rgb, #rrggbb, rgb(), rgba(), and var() chains.
function parse(v) {
  if (Array.isArray(v)) return v;        // already composited
  v = expand(String(v)).trim();
  let m = v.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = [...h].map(c => c + c).join("");
    const n = parseInt(h.slice(0, 6), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255, h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1];
  }
  m = v.match(/^rgba?\(([^)]*)\)$/i);
  if (m) {
    const p = m[1].split(",").map(x => parseFloat(x.trim()));
    return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
  }
  throw new Error("cannot parse colour: " + v);
}
// Flatten a possibly-translucent colour onto an opaque backdrop.
const over = (fg, bg) => {
  const F = parse(fg), B = parse(bg);
  return [0, 1, 2].map(i => Math.round(F[3] * F[i] + (1 - F[3]) * B[i])).concat(1);
};
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const lum = c => { const [r, g, b] = Array.isArray(c) ? c : parse(c); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hexOf = c => "#" + (Array.isArray(c) ? c : parse(c)).slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, "0")).join("");

// fg may be translucent; composite it onto bg before measuring, per WCAG.
function cr(fg, bg) { const B = parse(bg); return ratio(over(fg, B), B); }

const AA = 4.5;
function want(fg, bg, min, label) {
  const r = cr(TOK[fg] || fg, TOK[bg] || bg);
  ck(r >= min, `${r.toFixed(2).padStart(5)} ≥ ${min}  ${label}`);
}

/* ---------- 1. body text on every surface it lands on ---------- */
console.log("\ntext on surfaces (AA 4.5:1 — all of this type is under 18.66px)");
for (const surface of ["--panel", "--bg", "--panel-2", "--panel-3"]) {
  for (const ink of ["--txt", "--dim", "--dimmer"]) {
    want(ink, surface, AA, `${ink} on ${surface}`);
  }
}

/* ---------- 2. status inks on their own soft chips ---------- */
// .pill and .f-chip put --green-ink on --green-soft, which is 14% green over
// whatever is behind the chip. The pill sits on the modal, the chip on --panel-2;
// --panel-2 is the darker of the two, so measure the worse case.
console.log("\nstatus ink on its own soft chip, composited over --panel-2");
for (const k of ["green", "yellow", "red"]) {
  const chip = over(TOK[`--${k}-soft`], TOK["--panel-2"]);
  const r = ratio(TOK[`--${k}-ink`], chip);
  ck(r >= AA, `${r.toFixed(2).padStart(5)} ≥ ${AA}  --${k}-ink on --${k}-soft (chip ${hexOf(chip)})`);
}
const blueChip = over(TOK["--blue-soft"], TOK["--panel-2"]);
ck(ratio(TOK["--blue"], blueChip) >= AA,
   `${ratio(TOK["--blue"], blueChip).toFixed(2).padStart(5)} ≥ ${AA}  --blue on --blue-soft (chip ${hexOf(blueChip)})`);
console.log("\nstatus ink and links on plain surfaces");
for (const k of ["--green-ink", "--yellow-ink", "--red-ink", "--blue"])
  for (const s of ["--panel", "--panel-2"]) want(k, s, AA, `${k} on ${s}`);

/* ---------- 3. inks on solid fills — the avatar problem ---------- */
// The avatar disc is filled from JS with COLOR[s] and takes .avatar.<status>'s
// ink. This is the check that forced --on-yellow to exist.
console.log("\nink on the solid status fill it sits on (.avatar, .icon-btn.danger)");
want("--on-green", "--green", AA, "--on-green on --green");
want("--on-yellow", "--yellow", AA, "--on-yellow on --yellow");
want("--on-red", "--red", AA, "--on-red on --red");

// Buttons are gradients: the LIGHT stop is the half that fails, so check both.
console.log("\nbutton label on BOTH gradient stops");
for (const [tok, ink, who] of [["--btn-red", "--on-red", "#endCall / .btn-primary"],
                               ["--btn-green", "--on-green", "#startCall"]]) {
  const stops = expand(TOK[tok]).match(/#[0-9a-f]{6}/gi) || [];
  ck(stops.length === 2, `${tok} has two stops (${stops.join(" ")})`);
  stops.forEach((s, i) => {
    const r = ratio(TOK[ink], s);
    ck(r >= AA, `${r.toFixed(2).padStart(5)} ≥ ${AA}  ${ink} on ${tok} stop ${i + 1} ${s}  — ${who}`);
  });
}
// The crest is type on --crest-grad's first stop, which is --red. It must
// DECLARE its ink: inheriting --txt worked by luck on the dark theme and gives
// dark ink on a red disc here. Inherited colour is the trap a token sweep misses.
const crest = rules.find(r => r.sel === ".crest");
const crestInk = crest && (crest.decls.match(/(?:^|;)\s*color\s*:([^;]*)/) || [])[1];
ck(!!crestInk, ".crest declares its own colour (does not inherit --txt onto red)");
if (crestInk) want(crestInk.trim(), "--red", AA, "crest wordmark on --crest-grad start");
want("--motto-ink", "--panel", AA, "--motto-ink on the login card");

/* ---------- 4. the map ---------- */
// paintMap() concatenates TINT[s][sel] onto COLOR[s]. Rebuild the exact fills
// it will produce and check them the way the eye will see them: composited on
// --panel, distinct from each other and from the paper.
const js = src.slice(src.indexOf("<script>"));
const grab = n => { const m = js.match(new RegExp(`const ${n}\\s*=\\s*\\{([^}]*)\\}`, "s")); return m && m[1]; };
const COLOR = grab("COLOR"), INK = grab("INK"), TINT = grab("TINT");
ck(!!COLOR && !!INK && !!TINT, "COLOR, INK and TINT are all defined in JS");

const pick = (blob, k, re) => { const m = blob.match(new RegExp(`${k}\\s*:\\s*${re}`, "i")); return m && m[1]; };
const fills = {};
console.log("\nLGA fills as paintMap() will actually build them");
for (const k of ["green", "yellow", "red"]) {
  const base = pick(COLOR, k, '"(#[0-9a-f]{6})"');
  const alphas = pick(TINT, k, '\\[\\s*"([0-9a-f]{2})"\\s*,\\s*"([0-9a-f]{2})"\\s*\\]');
  const both = TINT.match(new RegExp(`${k}\\s*:\\s*\\[\\s*"([0-9a-f]{2})"\\s*,\\s*"([0-9a-f]{2})"\\s*\\]`, "i"));
  ck(!!base && !!both, `${k}: COLOR is 6-digit hex and TINT is a two-alpha pair`);
  fills[k] = over(base + both[1], TOK["--panel"]);
  const sel = over(base + both[2], TOK["--panel"]);
  console.log(`  info  ${k.padEnd(6)} unselected ${hexOf(fills[k])}  selected ${hexOf(sel)}`);
  // the label must stay readable on both
  const r = Math.min(ratio(TOK["--map-label"], fills[k]), ratio(TOK["--map-label"], sel));
  ck(r >= AA, `${r.toFixed(2).padStart(5)} ≥ ${AA}  --map-label on the ${k} LGA fill`);
}

// Distinctness. Luminance alone is the wrong metric for adjacent area fills —
// these are hue-separated pastels — so require a channel-difference floor as
// well, which is what actually distinguishes sage from gold from rose.
const chan = (a, b) => Math.max(...[0, 1, 2].map(i => Math.abs(a[i] - b[i])));
console.log("\nLGA fills must be distinguishable from each other and from the paper");
for (const [a, b] of [["green", "yellow"], ["yellow", "red"], ["green", "red"]])
  ck(chan(fills[a], fills[b]) >= 24,
     `${String(chan(fills[a], fills[b])).padStart(5)} ≥ 24 max-channel Δ  ${a} vs ${b}`);
for (const k of ["green", "yellow", "red"])
  ck(chan(fills[k], parse(TOK["--bg"])) >= 20,
     `${String(chan(fills[k], parse(TOK["--bg"]))).padStart(5)} ≥ 20 max-channel Δ  ${k} vs --bg`);

/* ---------- 5. the light-theme traps ---------- */
console.log("\nlight-theme traps");
const hover = rules.find(r => r.sel === ".lga-shape:hover");
ck(hover && !/brightness\(\s*(1\.[1-9]|[2-9])/.test(hover.decls),
   "no .lga-shape:hover brightness boost (must darken on light, not wash out)");
const muted = rules.find(r => r.sel === ".lga-shape.muted");
const mo = muted && parseFloat((muted.decls.match(/opacity\s*:\s*([\d.]+)/) || [])[1]);
ck(mo >= 0.3, `.lga-shape.muted opacity raised for light (${mo}) — .14 vanishes on sand`);

// The two paint-order halos sit UNDER dark labels now, so they must be pale.
for (const h of ["--map-halo", "--map-halo-tag"])
  ck(lum(over(TOK[h], TOK["--panel"])) > 0.5, `${h} is a pale halo (dark labels need light halos)`);
ck(lum(TOK["--map-label"]) < 0.5, "--map-label is dark ink");

// --on-status could not survive: no single value clears AA on all three discs.
ck(!("--on-status" in TOK), "--on-status retired from :root");
ck(!/--on-status/.test(css), "--on-status is unreferenced anywhere in the sheet");
ck(/\.avatar\.yellow\s*\{[^}]*--on-yellow/.test(css), ".avatar carries a per-status ink");
ck(/mAvatar"\)\.className\s*=\s*"avatar "/.test(js), "openAgent sets the avatar's status class");

/* ---------- 6. the token architecture still holds ---------- */
console.log("\ntoken architecture");
const strays = [];
rules.filter(r => r.sel !== ":root").forEach(r => {
  for (const m of r.decls.matchAll(/#[0-9a-f]{3,8}\b|\brgba?\([^)]*\)/gi)) {
    if (/^rgba?\(\s*var\(/i.test(m[0])) continue;
    strays.push(`${r.sel} -> ${m[0]}`);
  }
});
ck(strays.length === 0, `no colour literal outside :root (${strays.length})`);
strays.forEach(s => console.log("         " + s));
for (const k of ["green", "yellow", "red"]) {
  ck(hexOf(pick(COLOR, k, '"(#[0-9a-f]{6})"')) === hexOf(`rgb(${TOK["--" + k + "-rgb"]})`),
     `COLOR.${k} matches --${k}-rgb`);
  ck(hexOf(pick(INK, k, '"(#[0-9a-f]{6})"')) === hexOf(TOK[`--${k}-ink`]), `INK.${k} matches --${k}-ink`);
}

console.log(fail ? `\n${fail} CHECK(S) FAILED` : "\nall checks passed");
process.exit(fail ? 1 : 0);
