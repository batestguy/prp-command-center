// Throwaway: the checks that need a real browser.
//
// This discharges two debts at once.
//
// The first is the drill-down runtime confirmation the user asked for back in
// Stage 1 and which was never done — the geometry was swapped underneath it and
// only a static code trace and DOM-stubbed harnesses ever confirmed it. The
// second is Stage 4's by-eye list: a token can measure 4.79:1 in :root and still
// paint something else once cascade, alpha and inheritance have had their turn.
// verify_stage4.js measures the tokens. This measures the pixels.
//
// Everything here is an assertion, not a screenshot review, EXCEPT the four PNGs
// at the end, which exist so a human (or an agent that can see) can judge the
// things no number captures.

"use strict";
const B = require("./browser");

let fail = 0;
const ck = (c, m) => { console.log((c ? "  ok    " : "  FAIL  ") + m); if (!c) fail++; };

/* WCAG 2.1 sRGB relative luminance, same maths as verify_stage4.js — but fed
   from getComputedStyle rather than from the stylesheet, which is the point. */
const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number);
const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const lum = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
const ratio = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b));
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };

(async () => {
const { browser, page, net, errs } = await B.open();

/* ---------- boot ---------------------------------------------------- */
console.log("\nboot");
const ms = await B.login(page);
await B.sleep(400);
ck(net.length === 0, `zero network requests (${net.length})`);
net.forEach(u => console.log("         " + u));
ck(errs.length === 0, `zero console errors (${errs.length})`);
errs.forEach(e => console.log("         " + e));
ck(ms < 3000, `login to 20 painted LGAs in ${ms} ms`);

/* ---------- level 1: state -> LGA ------------------------------------ */
console.log("\ndrill-down, pointer");
const red = await page.evaluate(() =>
  lgas.findIndex(l => lgaStatus(lgaTally(l)) === "red"));
ck(red >= 0, `found a red LGA to drill into (index ${red})`);

const pt = await B.lgaPoint(page, red);
await page.mouse.click(pt.x, pt.y);
await B.sleep(700);
const sel = await page.evaluate(() => state.selected);
ck(sel === red, `clicking ${pt.name} at its pole selects it (state.selected=${sel})`);

/* ---------- level 2: LGA -> wards ------------------------------------ */
const wards = await page.evaluate(i => {
  const dots = [...document.querySelectorAll(".ward-dot")];
  const outside = dots.filter(g => {
    const c = g.querySelector("circle.core");
    return !inPoly([+c.getAttribute("cx"), +c.getAttribute("cy")], lgas[i].cell);
  }).length;
  return { n: dots.length, want: lgas[i].wards, outside };
}, red);
ck(wards.n === wards.want, `${wards.n} ward dots drawn, ${wards.want} expected`);
ck(wards.outside === 0, `every dot inside ${pt.name}'s own ring (${wards.outside} outside)`);

/* hover -> tooltip */
const dots = await B.wardPoints(page);
await page.mouse.move(dots[0].x, dots[0].y);
await B.sleep(250);
const tipTxt = await page.evaluate(() =>
  document.getElementById("tip").classList.contains("on")
    ? document.getElementById("tip").textContent : null);
ck(!!tipTxt, `hovering a ward dot shows the tooltip: ${JSON.stringify((tipTxt || "").slice(0, 46))}`);

/* ---------- level 3: ward -> agent ----------------------------------- */
await page.mouse.click(dots[0].x, dots[0].y);
await B.sleep(400);
const modal = await page.evaluate(() => ({
  on: document.getElementById("scrim").classList.contains("on"),
  name: document.getElementById("mName").textContent.trim(),
  sub: document.getElementById("mSub") ? document.getElementById("mSub").textContent.trim() : "",
  avatar: document.getElementById("mAvatar").className
}));
ck(modal.on, "clicking a ward dot opens the agent modal");
ck(modal.name && modal.name !== "—", `modal carries a real agent: ${JSON.stringify(modal.name)}`);
ck(/avatar (green|yellow|red)/.test(modal.avatar), `avatar takes its status class (${modal.avatar})`);

/* ---------- back out -------------------------------------------------- */
await page.keyboard.press("Escape");
await B.sleep(300);
await page.click("#backBtn");
await B.sleep(900);
ck(await page.evaluate(() => state.selected === null), "#backBtn returns to the state view");

/* ---------- the same three levels, keyboard only ---------------------- */
console.log("\ndrill-down, keyboard only");
await page.evaluate(i => document.querySelectorAll(".lga-shape")[i].focus(), red);
await page.keyboard.press("Enter");
await B.sleep(800);
ck(await page.evaluate(i => state.selected === i, red), "Enter on a focused LGA shape selects it");
await page.evaluate(() => document.querySelector(".ward-dot").focus());
await page.keyboard.press("Enter");
await B.sleep(300);
ck(await page.evaluate(() => document.getElementById("scrim").classList.contains("on")),
   "Enter on a focused ward dot opens the agent");
await page.keyboard.press("Escape");
await B.sleep(250);
ck(!await page.evaluate(() => document.getElementById("scrim").classList.contains("on")),
   "Esc closes the modal");
await page.keyboard.press("Escape");
await B.sleep(800);
ck(await page.evaluate(() => state.selected === null), "Esc again resets the view");

/* ---------- the same, via a sidebar row ------------------------------- */
console.log("\ndrill-down, sidebar row");
await page.evaluate(i => document.querySelector(`.lga-item[data-i="${i}"]`).click(), red);
await B.sleep(900);
ck(await page.evaluate(i => state.selected === i, red), "sidebar row selects the same LGA");
ck((await B.wardPoints(page)).length === wards.want, "sidebar route draws the same ward dots");

/* ---------- the drag guard -------------------------------------------- */
console.log("\ndrag guard");
await page.click("#backBtn");
await B.sleep(900);
const pt2 = await B.lgaPoint(page, red);
await B.drag(page, { x: pt2.x - 40, y: pt2.y }, 40, 0);
await B.sleep(400);
ck(await page.evaluate(() => state.selected === null),
   "a 40px drag released over an LGA does NOT select it (moved > 6 guard)");

/* ---------- hover must DARKEN on a light theme ------------------------ */
console.log("\nlight-theme behaviour, as rendered");
const pt3 = await B.lgaPoint(page, red);
await page.mouse.move(pt3.x, pt3.y);
await B.sleep(200);
const filt = await page.evaluate(i =>
  getComputedStyle(document.querySelectorAll(".lga-shape")[i]).filter, red);
const bright = (filt.match(/brightness\(([\d.]+)\)/) || [])[1];
ck(bright !== undefined && +bright < 1, `:hover darkens — filter is ${filt}`);

/* ---------- the avatar ink triple, measured on the painted pixels ------
   Status is DERIVED from lastReport, so pushing an agent's clock is the honest
   way to force each colour; nothing is stored and nothing is persisted. This is
   the pair no single --on-status token could cover, and until now the only
   evidence was arithmetic. */
console.log("\navatar ink, rendered");
for (const [want, hours] of [["green", 1], ["yellow", 30], ["red", 100]]) {
  const got = await page.evaluate(h => {
    agents[0].lastReport = Date.now() - h * 3600e3;
    openAgent(0);
    const el = document.getElementById("mAvatar"), cs = getComputedStyle(el);
    return { s: statusOf(agents[0]), fg: cs.color, bg: cs.backgroundColor, cls: el.className };
  }, hours);
  await page.evaluate(() => closeModal());
  await B.sleep(120);
  const r = ratio(got.fg, got.bg);
  ck(got.s === want && r >= 4.5,
     `${want.padEnd(6)} avatar: ${got.fg} on ${got.bg} = ${r.toFixed(2)}:1`);
}

/* ---------- hairline survives both zoom extremes ---------------------- */
console.log("\nzoom");
for (const [label, w] of [["6%", 0.06], ["125%", 1.25]]) {
  const px = await page.evaluate(f => {
    view.w = W * f; view.h = H * f; Object.assign(target, view); applyView();
    const el = document.querySelector(".lga-shape");
    return el.getBoundingClientRect().width /
           (el.getBBox().width / (view.w / W)) * parseFloat(getComputedStyle(el).strokeWidth);
  }, w);
  ck(px > 0, `at ${label} zoom the LGA hairline is still drawn (${px.toFixed(2)})`);
}
await page.evaluate(() => resetView());
await B.sleep(900);

/* ---------- screenshots for eyes -------------------------------------- */
console.log("\nscreenshots");
await B.shot(page, "01-state-desktop");
await page.evaluate(i => document.querySelector(`.lga-item[data-i="${i}"]`).click(), red);
await B.sleep(1000);
await B.shot(page, "02-lga-wards");
await page.evaluate(() => openAgent(agents.findIndex(a => statusOf(a) === "yellow")));
await B.sleep(350);
await B.shot(page, "03-agent-modal-yellow");
await page.evaluate(() => closeModal());
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await B.sleep(700);
await B.shot(page, "04-mobile");
console.log(`  wrote 4 PNGs to ${B.SHOTS}`);

/* the network guard has been live this entire run, not just at boot */
ck(net.length === 0, `still zero network requests after the full pass (${net.length})`);

await browser.close();
console.log(fail ? `\n${fail} CHECK(S) FAILED` : "\nall checks passed");
process.exit(fail ? 1 : 0);
})().catch(e => { console.error("\nHARNESS ERROR:", e); process.exit(2); });
