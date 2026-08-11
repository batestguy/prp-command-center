// Stage 9 — attribution, honesty, and the offline end-to-end pass.
//
//   node verify_stage9.js
//
// This stage is different from the other eight: most of what it asserts is a
// LICENCE OBLIGATION, not a design preference. The LGA rings in §2 are GRID3
// Nigeria redistributed via geoBoundaries under CC BY 4.0, and CC BY requires
// the credit to travel with the work. So the checks here are deliberately
// stricter than "the string is in the file":
//
//   - the credit must be in the DOM *and* rendered at 1280 AND at 390. A
//     display:none credit on mobile is not attribution on mobile, and #zoomHint
//     next door proves that corner of the map is exactly where things get
//     hidden at narrow widths;
//   - it must not be inside the collapsed <details>. A notice nobody can see
//     without opening a drawer is not "reasonable to the medium";
//   - it must be legible over the map, which is why it sits on --overlay rather
//     than on bare SVG where a red LGA fill would sit under it.
//
// The second half of the stage is the full-flow pass the plan has owed since
// Stage 1: login -> red LGA -> red dot -> call -> persist across reload -> CSV.
// That is run over file:// with the network listener armed, which is the only
// honest form of "works offline".

"use strict";
const fs = require("fs");
const path = require("path");
const B = require("./browser");

const APP_FILE = path.resolve(__dirname, "..", "prp-command-center.html");

let pass = 0, fail = 0;
const ck = (ok, msg, extra) => {
  (ok ? pass++ : fail++);
  console.log(`  ${ok ? "ok  " : "FAIL"} ${msg}${extra != null ? "   " + extra : ""}`);
};

const src = fs.readFileSync(APP_FILE, "utf8");

// ---------------------------------------------------------------- static
console.log("static");

ck(/GRID3 Nigeria via geoBoundaries \(CC BY 4\.0\)/.test(src),
   "the CC BY attribution string is present, byte-exact");
ck(/indicative<\/b> ward positions/.test(src),
   "the honesty line names ward positions as indicative");

// The credit must not be buried in the dossier. Locate both and compare.
const detailsBlock = (src.match(/<details class="dossier">[\s\S]*?<\/details>/) || [""])[0];
ck(!/id="mapCredit"/.test(detailsBlock),
   "the always-visible credit is NOT inside the collapsed <details>");

// It must not be hidden at any breakpoint. Scan every display:none rule for the
// credit's own selectors -- this is the #zoomHint mistake, one element over.
const hidesCredit = /(#mapCredit|\.lg-credit|#legend)\s*\{[^}]*display\s*:\s*none/.test(src);
ck(!hidesCredit, "no rule sets display:none on the credit, the legend, or its class");

// Anchor on the MARKUP site. An earlier draft of this check opened with `\.demo-note`
// -- an escaped literal dot -- which only ever matched the CSS selector `.demo-note{`
// and could never have caught the line being edited. It passed for the wrong reason
// right up until it failed for the wrong reason.
ck(/class="demo-note">Demonstration build\. Any credentials are accepted and no data leaves this device\.<\/p>/
     .test(src),
   "the .demo-note honesty line is still verbatim");

// Zero-network is a hard constraint, and Stage 9 is where it is signed off.
ck(!/<img[^>]+src=["'](?!data:)/i.test(src), "no <img> with a non-data: src");
// The SVG namespace is an IDENTIFIER, not an address -- createElementNS requires
// that exact string and never dereferences it. Exempt it by name rather than
// loosening the pattern, which would let a real endpoint through.
const SVG_NS = "http://www.w3.org/2000/svg";
const urls = (src.replace(/<!--[\s\S]*?-->/g, "")
                 .replace(/\/\*[\s\S]*?\*\//g, "")
                 .replace(/(^|[^:])\/\/[^\n]*/g, "$1")
                 .match(/https?:\/\/[^\s"')]+/g) || []).filter(u => u !== SVG_NS);
ck(urls.length === 0,
   "no fetchable http(s) URL in code (the SVG namespace is exempt by name)",
   urls.length ? [...new Set(urls)].join(", ") : "none beyond the XML namespace");

// ---------------------------------------------------------------- runtime
(async () => {
  console.log("\nruntime — file:// , network listener armed");
  const { browser, page, net, errs } = await B.open({ width: 1280, height: 800 });
  await B.login(page);
  await B.sleep(400);

  const creditAt = p => p.evaluate(() => {
    const c = document.getElementById("mapCredit");
    if (!c) return { present: false };
    const cs = getComputedStyle(c), r = c.getBoundingClientRect();
    const lg = document.getElementById("legend").getBoundingClientRect();
    const panel = document.getElementById("mapPanel").getBoundingClientRect();
    return {
      present: true,
      shown: cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0
             && r.width > 0 && r.height > 0,
      text: c.textContent.replace(/\s+/g, " ").trim(),
      over: c.scrollWidth - c.clientWidth,
      // inside the legend's translucent box, not floating on bare map
      boxed: r.left >= lg.left - 1 && r.right <= lg.right + 1 && r.bottom <= lg.bottom + 1,
      inPanel: r.left >= panel.left - 1 && r.right <= panel.right + 1 && r.bottom <= panel.bottom + 1
    };
  });

  // The legend used to FLOAT over the bottom-left of the map, and the checks below
  // it are the ones that were missing while it did. It hid Bogoro entirely (100%,
  // at every width measured) plus half of Tafawa Balewa and slices of Dass,
  // Alkaleri and Toro — all of them in Bauchi South, the candidate's own district.
  // An LGA that cannot be seen on a board claiming "all 212 wards at once" is a
  // correctness failure, not a cosmetic one, and nothing in any harness noticed
  // for four stages because everything asked whether the CREDIT was present.
  //
  // Overlap is measured against each path's bounding rect, which OVER-states the
  // shape (a concave LGA does not fill its own box). That bias is deliberate: it
  // fails loud on a near miss rather than passing on a real one. It reports the
  // offenders by name and by percentage so a regression reads "Bogoro 100%"
  // instead of "false" — which is the difference between a diagnosis and an alarm.
  const legendGeom = p => p.evaluate(() => {
    const lg = document.getElementById("legend").getBoundingClientRect();
    const map = document.getElementById("map").getBoundingClientRect();
    const panel = document.getElementById("mapPanel").getBoundingClientRect();
    const zh = document.getElementById("zoomHint");
    const zr = zh.getBoundingClientRect();
    const hits = (r, s) => Math.max(0, Math.min(r.right, s.right) - Math.max(r.left, s.left))
                         * Math.max(0, Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top));
    const covered = [...document.querySelectorAll(".lga-shape")].map(el => {
      const r = el.getBoundingClientRect();
      const area = r.width * r.height;
      return { name: lgas[+el.dataset.i].name, pct: area ? hits(r, lg) / area : 0 };
    }).filter(o => o.pct > 0)
      .sort((a, b) => b.pct - a.pct)
      .map(o => o.name + " " + Math.round(o.pct * 100) + "%");
    return {
      covered,
      // #zoomHint is absolute against #mapPanel, not the SVG, so its bottom offset
      // has to carry --map-strip-h. This is what keeps that token honest.
      zoomHidden: getComputedStyle(zh).display === "none",
      zoomHits: hits(zr, lg) > 0,
      // a strip below the map, not an overlay on it
      inPanel: lg.left >= panel.left - 1 && lg.right <= panel.right + 1
               && lg.bottom <= panel.bottom + 1,
      belowMap: lg.top >= map.bottom - 1
    };
  });

  const c1 = await creditAt(page);
  ck(c1.present && c1.shown, "the credit is rendered at 1280x800");
  ck(/CC BY 4\.0/.test(c1.text) && /indicative ward positions/.test(c1.text),
     "and carries both the licence and the honesty line", c1.text.slice(0, 64) + "…");
  ck(c1.boxed, "it sits inside the key strip, so the licence travels with the key");
  ck(c1.over <= 1 && c1.inPanel, "no overflow, and it stays inside the map panel at 1280",
     c1.over + "px");

  const g1 = await legendGeom(page);
  ck(g1.covered.length === 0,
     "NO LGA is hidden behind the key at 1280 — the reason the key left the map",
     g1.covered.length ? g1.covered.join(", ") : "0 of 20 shapes touched");
  ck(!g1.zoomHits, "#zoomHint clears the strip at 1280 (--map-strip-h is honest)");
  ck(g1.inPanel && g1.belowMap,
     "the key is a strip inside #mapPanel and below #map, not an overlay on it");
  await B.shot(page, "s9-credit-1280");

  // 1024x768 is the OTHER desktop target, and it is the one that binds: the map
  // column is narrower there, so the credit wraps to a second flex row and the
  // strip grows from 62px to 84px. --map-strip-h is a single reservation that has
  // to clear the tallest desktop case, so checking only 1280 would have let a
  // 62px token ship and put #zoomHint on top of the strip at the smaller size.
  console.log("\nruntime — 1024x768 (the desktop width where the strip is TALLEST)");
  await page.setViewport({ width: 1024, height: 768 });
  await B.sleep(350);
  const g15 = await legendGeom(page);
  const c15 = await creditAt(page);
  ck(c15.present && c15.shown && c15.over <= 1, "the credit still renders at 1024");
  ck(g15.covered.length === 0, "NO LGA is hidden behind the key at 1024",
     g15.covered.length ? g15.covered.join(", ") : "0 of 20 shapes touched");
  ck(!g15.zoomHits, "#zoomHint clears the taller strip at 1024 — the binding case for the token");
  await page.setViewport({ width: 1280, height: 800 });
  await B.sleep(300);

  console.log("\nruntime — 390x844 (the width where #zoomHint disappears)");
  await page.setViewport({ width: 390, height: 844 });
  await B.sleep(300);
  await page.evaluate(() => showTab("mapPanel"));
  await B.sleep(400);
  const c2 = await creditAt(page);
  const g2 = await legendGeom(page);
  ck(g2.zoomHidden, "control: #zoomHint IS hidden at 390 (so this width really does hide things)");
  ck(c2.present && c2.shown, "the credit is STILL rendered at 390 — attribution survives the breakpoint");
  ck(c2.over <= 1 && c2.inPanel, "and does not overflow the map panel at 390", c2.over + "px");
  // The floating version was WORSE here, not better: at ~500px it covered Bogoro
  // 100%, Tafawa Balewa 62%, Alkaleri 36% and Dass 23%. No fixed corner is safe,
  // because Bauchi's letterboxing flips from side columns to top/bottom bands as
  // the column narrows — which is why this is asserted at both widths.
  ck(g2.covered.length === 0,
     "NO LGA is hidden behind the key at 390 either",
     g2.covered.length ? g2.covered.join(", ") : "0 of 20 shapes touched");
  ck(g2.inPanel && g2.belowMap, "and it is still a strip below the map at 390");

  // 500 is here because 390 turned out NOT to be binding. Restoring the floating
  // legend to prove these checks can fail reported "Bogoro 100%" at 1280 and
  // nothing at all at 1024 or 390 — at those widths the map is width-constrained
  // and the bottom-left corner is dead space, so the old box happened to miss.
  // At ~500 the single-panel layout is almost exactly Bauchi's aspect (0.737), so
  // the map nearly fills the panel and there is no dead corner left to hide in.
  // That is the width the plan measured Bogoro 100% and Tafawa Balewa 62% at, and
  // without it the mobile half of this invariant would be untested.
  console.log("\nruntime — 500x844 (single-panel, and the least letterboxed width)");
  await page.setViewport({ width: 500, height: 844 });
  await B.sleep(350);
  await page.evaluate(() => showTab("mapPanel"));
  await B.sleep(400);
  const g3 = await legendGeom(page);
  ck(g3.covered.length === 0,
     "NO LGA is hidden behind the key at 500 — the binding width below the breakpoint",
     g3.covered.length ? g3.covered.join(", ") : "0 of 20 shapes touched");
  ck(g3.inPanel && g3.belowMap, "and it is still a strip below the map at 500");
  await B.shot(page, "s9-credit-390");
  await page.setViewport({ width: 1280, height: 800 });
  await B.sleep(300);

  // ------------------------------------------------ the full flow, at last
  console.log("\nfull flow — login -> red LGA -> red dot -> call -> reload -> CSV");

  // Pick a RED LGA using the app's own status rule, then click its POLE.
  // Bounding-box centre lands in a neighbour on concave LGAs (see _build/README).
  const redIdx = await page.evaluate(() =>
    lgas.findIndex(l => lgaStatus(lgaTally(l)) === "red"));
  const redName = redIdx >= 0 ? await page.evaluate(i => lgas[i].name, redIdx) : "-";
  ck(redIdx >= 0, "found a red LGA by the app's own lgaStatus()", redName);

  const pt = await B.lgaPoint(page, redIdx);
  await page.mouse.move(pt.x, pt.y);
  await page.mouse.down();
  await page.mouse.up();
  await B.sleep(900);
  const sel = await page.evaluate(() => state.selected);
  ck(sel === redIdx, `clicking ${redName} at its pole selects it`, `state.selected=${sel}`);

  const dotCount = await page.evaluate(() => document.querySelectorAll(".ward-dot").length);
  ck(dotCount === await page.evaluate(i => lgas[i].wards, redIdx),
     "ward dots drawn, one per real ward", dotCount);

  // Open a RED agent inside it.
  const agentId = await page.evaluate(i => {
    const a = agents.find(x => x.lgaIndex === i && statusOf(x) === "red")
           || agents.find(x => x.lgaIndex === i);
    openAgent(a.id); return a.id;
  }, redIdx);
  await B.sleep(350);
  const modalOpen = await page.evaluate(() =>
    document.getElementById("scrim").classList.contains("on")
    && document.getElementById("mName").textContent.trim().length > 0);
  ck(modalOpen, "the agent modal opens with a name", "agent #" + agentId);

  // A real 5-second call.
  const callsBefore = await page.evaluate(i => agents[i].calls.length, agentId);
  await page.click("#startCall");
  await B.sleep(5200);
  const timerText = await page.evaluate(() => document.getElementById("timer").textContent.trim());
  await page.click("#endCall");
  await B.sleep(400);
  const logged = await page.evaluate(i => agents[i].calls.slice(-1)[0], agentId);
  const dur = logged && logged.durationInSeconds;
  ck(dur >= 4 && dur <= 8,
     "a ~5s call is logged with a duration",
     `timer showed ${timerText}, stored durationInSeconds=${dur}`);
  // The blueprint's hardest DO NOT. Assert the SHAPE of the record, not the
  // absence of a UI control -- a note field could be added without a textarea.
  ck(logged && Object.keys(logged).sort().join(",") === "agentId,durationInSeconds,timestamp",
     "the call record is duration metadata ONLY — no free-text note (hard constraint)",
     logged ? Object.keys(logged).join(",") : "-");

  const ward = await page.evaluate(i => agents[i].ward, agentId);

  // CSV export must contain the real ward name.
  const csv = await page.evaluate(() => {
    let captured = null;
    const realCreate = URL.createObjectURL;
    URL.createObjectURL = b => { captured = b; return "blob:stub"; };
    const realClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {};
    document.getElementById("exportBtn").click();
    URL.createObjectURL = realCreate;
    HTMLAnchorElement.prototype.click = realClick;
    return captured ? captured.text() : null;
  });
  ck(csv && csv.includes(ward),
     "the exported CSV contains the real ward name", ward);
  ck(csv && !/note/i.test(csv.split("\n")[0]),
     "and its header carries no note column",
     csv ? csv.split("\n")[0].replace(/"/g, "") : "-");

  // Persistence across a genuine reload.
  await page.keyboard.press("Escape");
  await B.sleep(250);
  await page.reload({ waitUntil: "load" });
  await B.sleep(500);
  await B.login(page);
  await B.sleep(500);
  const after = await page.evaluate(i => agents[i].calls.length, agentId);
  ck(after === callsBefore + 1,
     "the call survived a reload (prp.calls.v2)", `${callsBefore} -> ${after}`);
  const noV1 = await page.evaluate(() =>
    !localStorage.getItem("prp.calls") && !localStorage.getItem("prp.paid"));
  ck(noV1, "and no v1 storage key was written");

  // Keyboard-only pass.
  console.log("\nkeyboard-only");
  await page.keyboard.press("Escape");
  await B.sleep(300);
  await page.evaluate(() => document.getElementById("search").blur());
  await page.keyboard.press("/");
  await B.sleep(250);
  const focused = await page.evaluate(() => document.activeElement.id);
  ck(focused === "search", "`/` focuses the search box", focused);
  await page.keyboard.press("Escape");
  await page.evaluate(() => { document.getElementById("search").blur(); selectLGA(0); });
  await B.sleep(700);
  await page.keyboard.press("r");
  await B.sleep(800);
  ck(await page.evaluate(() => state.selected) === null, "`r` resets the view");

  ck(net.length === 0, "ZERO network requests across the whole flow — offline-safe",
     net.join(", ") || "none");
  ck(errs.length === 0, "zero console errors", errs.join(" | ") || "none");

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
