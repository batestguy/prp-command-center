// Stage 8 — the three new right-panel blocks.
//
//   node verify_stage8.js
//
// The stage adds no new data; everything rendered here already existed in the
// file. So the risks are not "is the number there" but "is it the RIGHT number":
//
//   - a zone list that misspells one LGA drops it silently and the tallies stop
//     summing to 212 (ZONES throws at load, and this proves the throw is armed);
//   - a scale KPI typed as 5,421 instead of derived from TOTAL_PU is correct
//     today and wrong the moment the ward data is regenerated;
//   - an outstanding figure computed against a different literal than the one
//     that pays it is off by a multiple of the stipend and looks plausible;
//   - and two rows that fit at 1280 may not fit at 390, which no amount of
//     reading the source can settle.
//
// The 74 / 63 / 75 ward split is the load-bearing assertion. 74 is externally
// attested for Bauchi North (DATA-SOURCES.md §7); the other two follow.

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

const zoneLit = (src.match(/const ZONES = (\[[\s\S]*?\n\])\.map\(/) || [])[1];
ck(!!zoneLit, "the ZONES literal parses out for inspection");
const Z = zoneLit ? eval(zoneLit) : [];
ck(Z.length === 3, "three senatorial districts", Z.length);
ck(Z.map(z => z[1].length).join("/") === "7/6/7",
   "7 / 6 / 7 LGAs — the published district sizes",
   Z.map(z => `${z[0]} ${z[1].length}`).join(", "));

const defLit = (src.match(/const LGA_DEF = (\[[\s\S]*?\n\]);/) || [])[1];
const DEF = eval(defLit);
const defNames = DEF.map(d => d[0]);
const zoned = [].concat(...Z.map(z => z[1]));
const strays = zoned.filter(n => !defNames.includes(n));
ck(strays.length === 0,
   "every zone name matches LGA_DEF byte-exactly (a typo would drop an LGA)",
   strays.length ? strays.join(", ") : "20/20");
ck(new Set(zoned).size === 20 && zoned.length === 20,
   "the three zones partition all 20 LGAs, no overlap", zoned.length + " entries");

// Derived, never typed. 5285 is the blueprint's wrong figure; 5421 is today's
// right one, and hardcoding either is the same mistake.
//
// Scan CODE, not prose: the file carries a comment that names both numbers in
// order to explain why neither is hardcoded, and a naive scan reads that as the
// very thing it forbids. Stripping comments is the honest fix — weakening the
// pattern would let a real literal through.
const code = src.replace(/<!--[\s\S]*?-->/g, "").replace(/\/\*[\s\S]*?\*\//g, "")
                .replace(/(^|[^:])\/\/[^\n]*/g, "$1");
ck(!/\b5285\b|5,285/.test(code), "the blueprint's wrong 5,285 appears nowhere in code");
ck(!/\b5421\b|5,421/.test(code), "and 5,421 is NOT hardcoded either — the KPI derives it from TOTAL_PU");

const stipendHits = (src.match(/\b75000\b/g) || []).length;
ck(stipendHits === 1, "the stipend literal 75000 appears exactly once, as STIPEND_FULL",
   stipendHits + " occurrence(s)");
ck(/const STIPEND_FULL = 75000;/.test(src) && /owed \+= STIPEND_FULL - a\.paymentAmount/.test(src),
   "outstanding accumulates against that same constant");

// The zone block must be built from ZONES, not from an index range — LGA_DEF is
// ordered north-to-south today, which makes lgas.slice(0,7) tempting and wrong.
const zoneRender = (src.match(/getElementById\("zoneRows"\)\.innerHTML = [\s\S]*?\}\)\.join\(""\);/) || [""])[0];
ck(/^getElementById\("zoneRows"\)\.innerHTML = ZONES\.map/.test(zoneRender.replace(/^document\./, "")),
   "the zone rows are built from ZONES");
ck(!/lgas\.slice\(|lgas\[\s*\d/.test(zoneRender),
   "and not from an LGA_DEF index range (that ordering is a coincidence)");

ck(/if \(!l\) throw new Error\("ZONES: no LGA named/.test(src) &&
   /throw new Error\("ZONES: ward sum/.test(src),
   "ZONES validates itself at load and THROWS — fail-loud, not degraded");

const rightPanel = (src.match(/<section class="panel" id="rightPanel">[\s\S]*?<\/section>/) || [""])[0];
ck(rightPanel.lastIndexOf("<details class=\"dossier\">") >
   rightPanel.lastIndexOf("id=\"zoneRows\""),
   "the dossier is still below the new blocks (Stage 7 rule: reference material stays last)");

// ---------------------------------------------------------------- runtime
(async () => {
  console.log("\nruntime — desktop 1280x800");
  const { browser, page, net, errs } = await B.open({ width: 1280, height: 800 });
  await B.login(page);
  await B.sleep(400);

  // --- the checksums ---
  const zt = await page.evaluate(() => ZONES.map(z => ({
    name: z.name, home: z.home, lgas: z.lgas.length,
    wards: z.lgas.reduce((s, l) => s + l.wards, 0),
    pu: z.lgas.reduce((s, l) => s + l.pollingUnits, 0)
  })));
  const totals = await page.evaluate(() => ({ w: TOTAL_WARDS, pu: TOTAL_PU, n: lgas.length,
                                              agents: agents.length, full: STIPEND_FULL }));
  zt.forEach(z => console.log(`       ${z.name.padEnd(15)} ${z.lgas} LGAs  ${String(z.wards).padStart(3)} wards  ${String(z.pu).padStart(5)} PU`));

  const wards = zt.map(z => z.wards).join("/");
  ck(wards === "74/63/75",
     "ward tallies are 74 / 63 / 75 — 74 is the externally attested Bauchi North figure", wards);
  ck(zt.reduce((s, z) => s + z.wards, 0) === totals.w,
     "and they sum to TOTAL_WARDS", totals.w);
  ck(zt.reduce((s, z) => s + z.pu, 0) === totals.pu,
     "zone polling units sum to TOTAL_PU", totals.pu);
  ck(zt.filter(z => z.home).length === 1 && zt.find(z => z.home).name === "Bauchi South",
     "exactly one zone is flagged home, and it is Bauchi South");

  // --- the scale KPI is derived, not typed ---
  const scale = await page.evaluate(() => ({
    v: document.getElementById("kScale").textContent,
    sub: document.getElementById("kScaleSub").textContent,
    expect: TOTAL_PU.toLocaleString("en-NG"),
    sumOfParts: lgas.reduce((s, l) => s + l.pollingUnits, 0)
  }));
  ck(scale.v === scale.expect && scale.sumOfParts === totals.pu,
     "the scale KPI equals TOTAL_PU, which equals the sum of its parts", scale.v);
  ck(scale.sub === `Polling units · ${totals.w} wards · ${totals.n} LGAs`,
     "its caption is built from the same live values", scale.sub);

  // --- outstanding, computed a second way ---
  const owed = await page.evaluate(() => ({
    shown: document.getElementById("kOwed").textContent,
    calc: agents.length * STIPEND_FULL - agents.reduce((s, a) => s + a.paymentAmount, 0)
  }));
  ck(owed.shown === "₦" + owed.calc.toLocaleString("en-NG") + " outstanding",
     "₦ outstanding matches an independently computed total", owed.shown);

  // --- and it RECOMPUTES: the plan's own Stage 8 verification, mechanised ---
  const before = owed.calc;
  const target = await page.evaluate(() => {
    const a = agents.find(x => x.paymentStatus === "unpaid");
    openAgent(a.id); return { id: a.id, amount: a.paymentAmount };
  });
  await B.sleep(250);
  await page.click("#markPaid");
  await B.sleep(350);
  const after = await page.evaluate(() =>
    agents.length * STIPEND_FULL - agents.reduce((s, a) => s + a.paymentAmount, 0));
  ck(before - after === totals.full - target.amount,
     "marking an unpaid agent paid drops the outstanding total by exactly one stipend",
     `₦${before.toLocaleString()} -> ₦${after.toLocaleString()}`);
  const shownAfter = await page.evaluate(() => document.getElementById("kOwed").textContent);
  ck(shownAfter === "₦" + after.toLocaleString("en-NG") + " outstanding",
     "and the header re-rendered to match", shownAfter);
  await page.keyboard.press("Escape");
  await B.sleep(250);

  // --- the dot uses the app's one status rule, not a second one ---
  const dots = await page.evaluate(() => {
    const rows = [...document.querySelectorAll("#zoneRows .zone-row")];
    return rows.map((row, i) => {
      const z = ZONES[i];
      const t = z.lgas.reduce((s, l) => { const q = lgaTally(l);
        for (const k in s) s[k] += q[k]; return s; },
        { green:0, yellow:0, red:0, paid:0, partial:0, unpaid:0 });
      return { cls: row.querySelector(".dot").className.replace("dot ", ""),
               expect: lgaStatus(t), home: !!row.querySelector(".home"),
               text: row.querySelector(".lbl").textContent.trim() };
    });
  });
  ck(dots.every(d => d.cls === d.expect),
     "every zone dot equals lgaStatus() of its summed tally",
     dots.map(d => d.cls).join(", "));
  ck(dots.filter(d => d.home).length === 1 && /^Bauchi South/.test(dots.find(d => d.home).text),
     "the Home badge is on the Bauchi South row and only there");
  // Guard the short label: "Home district" wraps at the 320px panel width and makes
  // that one row taller than the other two. The height check below would catch a
  // regression, but this says WHY in the failure message.
  ck(/<span class="home">Home<\/span>/.test(src),
     "the badge text is the short form that fits on one line");

  // --- fit: the one thing reading the source cannot settle ---
  const fit = p => p.evaluate(() => {
    const out = document.getElementById("kOwed").closest(".sec-title");
    const rows = [...document.querySelectorAll("#zoneRows .zone-row")];
    const hs = rows.map(r => r.getBoundingClientRect().height);
    return {
      headOver: out.scrollWidth - out.clientWidth,
      rowOver: Math.max(...rows.map(r => r.scrollWidth - r.clientWidth)),
      spread: Math.max(...hs) - Math.min(...hs),
      owedVisible: getComputedStyle(document.getElementById("kOwed")).display !== "none"
    };
  });
  const f1 = await fit(page);
  ck(f1.headOver <= 1, "Payment-health header does not overflow at 1280", f1.headOver + "px");
  ck(f1.rowOver <= 1, "no zone row overflows at 1280", f1.rowOver + "px");
  ck(f1.spread < 6, "all three zone rows are the same height (no label wrapped)", f1.spread.toFixed(1) + "px");
  await B.shot(page, "s8-right-1280");

  console.log("\nruntime — mobile 390x844");
  await page.setViewport({ width: 390, height: 844 });
  await B.sleep(400);
  await page.evaluate(() => showTab("rightPanel"));
  await B.sleep(400);
  const f2 = await fit(page);
  ck(f2.owedVisible, "the outstanding figure is still rendered on mobile");
  ck(f2.headOver <= 1, "Payment-health header does not overflow at 390", f2.headOver + "px");
  ck(f2.rowOver <= 1, "no zone row overflows at 390", f2.rowOver + "px");
  ck(f2.spread < 6, "and none of them wrapped at 390", f2.spread.toFixed(1) + "px");
  await B.shot(page, "s8-right-390");

  ck(net.length === 0, "zero network requests", net.join(", ") || "none");
  ck(errs.length === 0, "zero console errors", errs.join(" | ") || "none");

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
