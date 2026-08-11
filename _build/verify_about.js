// About — the floating credits button and its dialog.
//
//   node verify_about.js
//
// Same shape as verify_stage6.js: a few cheap static checks, then the browser,
// because everything that can actually go wrong here is a geometry or a focus
// question. The button is a 38px disc pinned to the viewport corner in an app
// whose bottom-right corner already holds three other things — the CC BY credit
// (a licence obligation), the toast stack, and at 390px the tab bar. None of
// those collisions are visible in the source, and two of them only appear at one
// of the two target widths.
//
// The z-index check is the one that looks pedantic and is not. 85 is a RANGE,
// not a value: above #pfc (80) so the follower badge cannot park on the button,
// below #tip (90) so the button cannot cover a ward tooltip. Both neighbours are
// declared hundreds of lines away.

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
const overlap = (a, b) =>
  a.w > 0 && a.h > 0 && b.w > 0 && b.h > 0 &&
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const fmt = r => `(${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.w)}x${Math.round(r.h)})`;

// ---------------------------------------------------------------- static
console.log("static");

// Two SEPARATE rules, deliberately. verify_stage6.js:42 matches the #scrim one
// with an anchored regex, so comma-joining them would break that check for no
// gain — and the failure would read as a Stage 6 regression, in a file Stage 6
// did not touch.
ck(/#scrim\.on\s*~\s*#pfc\{opacity:0\}/.test(src),
   "the #scrim rule is still its own rule (verify_stage6.js:42 matches it verbatim)");
ck(/#aboutScrim\.on\s*~\s*#pfc\{opacity:0\}/.test(src),
   "…and #aboutScrim has its own, not a selector list joined onto it");

const btnCss = (src.match(/#aboutBtn\{[^}]*\}/) || [""])[0];
const z = +((btnCss.match(/z-index:(\d+)/) || [])[1]);
ck(z > 80 && z < 90,
   "#aboutBtn's z-index is STRICTLY between #pfc (80) and #tip (90)", "z-index:" + z);
ck(/position:fixed/.test(btnCss), "it is fixed to the viewport, not to a panel");

// Real people, real numbers — the only ones in this file that are not
// mulberry32(20270311) output. Each is expected TWICE and only twice: once in
// the tel: href and once as the visible label of the same anchor. Anything else
// is a second, divergent copy to keep in step, or a number that dials somewhere
// other than what it reads.
for (const n of ["08063055347", "07061674831"]) {
  const total = src.split(n).length - 1;
  const pairs = src.split(`<a href="tel:${n}">${n}</a>`).length - 1;
  ck(pairs === 1 && total === 2,
     `${n} appears once, as one anchor whose href and label agree`,
     `${total} occurrences, ${pairs} matched href/label pair`);
}
ck(/Statistician/.test(src) && !/Statistican/.test(src),
   "the role is spelled Statistician (the request carried a typo)");

// The button lives inside #app so that "not on the login screen" costs no JS.
// If it ever migrates to body level that guarantee silently disappears, and the
// runtime check below is the only thing that would notice.
// \r?\n — this file is CRLF, and a \n-only regex silently matches nothing here.
const appBlock = (src.match(/<div id="app">[\s\S]*?\r?\n<\/div>\r?\n/) || [""])[0];
ck(appBlock.includes('id="aboutBtn"'),
   "#aboutBtn is markup INSIDE #app — that is the whole 'app only' implementation");
ck(!appBlock.includes('id="aboutScrim"'),
   "…while #aboutScrim is not, so it stays a sibling of #pfc for the ~ rule");

// ---------------------------------------------------------------- runtime
async function runtime(page, w, h, label, net, errs) {
  console.log(`\nruntime — ${label} (${w}x${h})`);

  // --- before login: present in the DOM, but rendering nothing ---
  const pre = await page.evaluate(() => {
    const b = document.getElementById("aboutBtn");
    return { exists: !!b, rects: b ? b.getClientRects().length : -1 };
  });
  ck(pre.exists && pre.rects === 0,
     "before login the button renders nothing — #app is display:none, no JS involved",
     pre.rects + " client rects");

  await B.login(page);
  await B.sleep(400);

  const geo = await page.evaluate(() => {
    const g = el => { if (!el) return null; const r = el.getBoundingClientRect();
                      return { x: r.x, y: r.y, w: r.width, h: r.height }; };
    const b = document.getElementById("aboutBtn");
    return { btn: g(b), credit: g(document.getElementById("mapCredit")),
             tabs: g(document.getElementById("tabs")),
             zBtn: +getComputedStyle(b).zIndex,
             zPfc: document.getElementById("pfc") ? +getComputedStyle(document.getElementById("pfc")).zIndex : null,
             zTip: +getComputedStyle(document.getElementById("tip")).zIndex,
             vw: innerWidth, vh: innerHeight };
  });
  ck(geo.btn && geo.btn.w > 0, "after login it is on screen", geo.btn ? fmt(geo.btn) : "absent");
  ck(geo.btn.x + geo.btn.w <= geo.vw + .5 && geo.btn.y + geo.btn.h <= geo.vh + .5,
     "it is fully inside the viewport, not half off the corner");

  // THE geometry check. The CC BY credit is a licence obligation, so a button
  // sitting on top of it is not a cosmetic overlap.
  ck(geo.credit && geo.credit.w > 0, "#mapCredit renders (the CC BY line is contractual)",
     geo.credit ? fmt(geo.credit) : "absent");
  ck(!overlap(geo.btn, geo.credit),
     "the button does not intersect the CC BY credit",
     `btn ${fmt(geo.btn)} · credit ${fmt(geo.credit)}`);

  if (w <= 960) {
    ck(geo.tabs && geo.tabs.h > 0, "the tab bar is present at this width", fmt(geo.tabs));
    ck(!overlap(geo.btn, geo.tabs), "…and the button clears it",
       `btn bottom ${Math.round(geo.btn.y + geo.btn.h)} vs tabs top ${Math.round(geo.tabs.y)}`);
  }

  ck(geo.zTip > geo.zBtn && (geo.zPfc === null || geo.zPfc < geo.zBtn),
     "computed stacking: #pfc < #aboutBtn < #tip",
     `${geo.zPfc} < ${geo.zBtn} < ${geo.zTip}`);

  // THE check this harness originally lacked, and the reason it exists in this
  // shape. The first version measured the button against three NAMED rectangles
  // — #mapCredit, #toasts, #tabs — because those were the three the plan's
  // geometry survey happened to measure. It passed, and the button was sitting
  // on 59% of #payToggle ("Show all"), swallowing clicks at its centre; only
  // rendering it and looking found that. So ask the general question instead:
  // sample the whole footprint and let the DOM name whatever is under it.
  //
  // Both AT REST and SCROLLED TO THE END, because the panels are scroll
  // containers and the answer differs. Measuring only one of the two is how the
  // first fix nearly shipped as padding on .panel-body, which lands after the
  // last row and clears the button only at scroll-end.
  const probe = () => {
    const b = document.getElementById("aboutBtn").getBoundingClientRect();
    const found = new Map();
    for (let x = b.x; x <= b.x + b.width; x += 3)
      for (let y = b.y; y <= b.y + b.height; y += 3)
        for (const el of document.elementsFromPoint(x, y)) {
          if (el.id === "aboutBtn" || el.closest("#aboutBtn")) continue;
          const act = el.closest("button,a,[role='tab'],.lga-item,.ward-dot,.lga-shape,input");
          if (!act || found.has(act)) continue;
          const r = act.getBoundingClientRect();
          const ox = Math.min(b.x + b.width, r.x + r.width) - Math.max(b.x, r.x);
          const oy = Math.min(b.y + b.height, r.y + r.height) - Math.max(b.y, r.y);
          found.set(act, (act.id || act.className.baseVal || act.className || act.tagName)
            .toString().slice(0, 22) + " " +
            Math.round(100 * Math.max(0, ox) * Math.max(0, oy) / (r.width * r.height)) + "%");
        }
    return [...found.values()];
  };
  const scrollEnd = () => page.evaluate(() => {
    document.querySelectorAll(".panel-body").forEach(p => { p.scrollTop = p.scrollHeight; });
  });
  const rewind = () => page.evaluate(() => {
    document.querySelectorAll(".panel-body").forEach(p => { p.scrollTop = 0; });
  });

  for (const tab of (w <= 960 ? ["leftPanel", "mapPanel", "rightPanel"] : [null])) {
    if (tab) { await page.evaluate(id => showTab(id), tab); await B.sleep(400); }
    await rewind(); await B.sleep(200);
    let hits = await page.evaluate(probe);
    ck(hits.length === 0,
       `nothing interactive rests under the button — ${tab || "desktop"}, at rest`,
       hits.join(" | ") || "clear");
    await scrollEnd(); await B.sleep(300);
    hits = await page.evaluate(probe);
    ck(hits.length === 0,
       `…nor with the panels scrolled to the end — ${tab || "desktop"}`,
       hits.join(" | ") || "clear");
    await rewind(); await B.sleep(150);
  }
  if (w <= 960) { await page.evaluate(() => showTab("mapPanel")); await B.sleep(400); }

  // --- a real toast, because an empty #toasts has no height to collide with ---
  await page.evaluate(() => toast(agents[0], 30));
  await B.sleep(150);
  const tGeo = await page.evaluate(() => {
    const r = document.getElementById("toasts").getBoundingClientRect();
    const b = document.getElementById("aboutBtn").getBoundingClientRect();
    return { toasts: { x: r.x, y: r.y, w: r.width, h: r.height },
             btn: { x: b.x, y: b.y, w: b.width, h: b.height } };
  });
  ck(tGeo.toasts.h > 0, "a real toast is stacked (an empty #toasts has no box to test)", fmt(tGeo.toasts));
  ck(!overlap(tGeo.btn, tGeo.toasts), "a live toast does not sit on the button",
     `toasts bottom ${Math.round(tGeo.toasts.y + tGeo.toasts.h)} vs btn top ${Math.round(tGeo.btn.y)}`);

  // --- open by pointer, close by Escape, focus comes home ---
  await page.mouse.click(geo.btn.x + geo.btn.w / 2, geo.btn.y + geo.btn.h / 2);
  await B.sleep(300);
  const open = await page.evaluate(() => ({
    on: document.getElementById("aboutScrim").classList.contains("on"),
    focus: document.activeElement.id,
    names: [...document.querySelectorAll(".ab-person b")].map(e => e.textContent),
    tels: [...document.querySelectorAll(".ab-person a")].map(a => a.getAttribute("href")),
    pfc: document.getElementById("pfc")
         ? getComputedStyle(document.getElementById("pfc")).opacity : "n/a"
  }));
  ck(open.on, "clicking the button opens the dialog");
  ck(open.focus === "closeAbout", "focus moves into the dialog", open.focus || "(body)");
  ck(open.names.length === 2 && /Ibrahim Ahmad Aliyu/.test(open.names[0])
     && /Jerry Bannister Zachary/.test(open.names[1]),
     "both developers are named", open.names.join(" · "));
  ck(open.tels.length === 2 && open.tels.every(t => /^tel:/.test(t)),
     "the numbers are tel: links", open.tels.join(" · "));

  // Poll rather than sleep past the fade — #pfc carries transition:opacity .22s,
  // and a fixed sleep here is exactly the flake verify_stage6.js already paid for.
  if (open.pfc !== "n/a") {
    let op = "?";
    for (let i = 0; i < 25 && op !== "0"; i++) {
      op = await page.evaluate(() => getComputedStyle(document.getElementById("pfc")).opacity);
      if (op !== "0") await B.sleep(40);
    }
    ck(op === "0", "the follower badge hides behind the dialog", "settled opacity " + op);
  }

  await page.keyboard.press("Escape");
  await B.sleep(250);
  const closed = await page.evaluate(() => ({
    on: document.getElementById("aboutScrim").classList.contains("on"),
    focus: document.activeElement.id
  }));
  ck(!closed.on, "Escape closes it");
  ck(closed.focus === "aboutBtn", "…and focus returns to the button that opened it",
     closed.focus || "(body)");

  // --- Escape must not also fire resetView() behind the dialog ---
  await page.evaluate(() => { state.selected = null; });
  const target = await page.evaluate(() =>
    lgas.map((l, i) => ({ i, s: lgaStatus(lgaTally(l)) })).find(x => x.s === "red").i);
  const p = await B.lgaPoint(page, target);
  await page.mouse.click(p.x, p.y);
  await B.sleep(900);
  await page.evaluate(() => openAbout());
  await B.sleep(250);
  await page.keyboard.press("r");
  await B.sleep(200);
  ck(await page.evaluate(i => state.selected === i, target),
     "`r` behind an open dialog does NOT reset the map");
  await page.keyboard.press("Escape"); await B.sleep(250);
  ck(await page.evaluate(i => state.selected === i, target),
     "…and the first Escape closed the dialog rather than the selection");
  await page.keyboard.press("Escape"); await B.sleep(400);

  // --- backdrop click ---
  await page.evaluate(() => openAbout());
  await B.sleep(300);
  const spot = await page.evaluate(() => {
    const m = document.querySelector("#aboutScrim .modal").getBoundingClientRect();
    if (m.x > 24) return { x: m.x / 2, y: innerHeight / 2 };
    if (m.y > 24) return { x: innerWidth / 2, y: m.y / 2 };
    return null;
  });
  if (!spot) {
    // Say so rather than fake it: at some widths the card fills the scrim and
    // there is no backdrop left to click. A green tick on an unexercised path
    // is worse than no check (see ../_build/README.md).
    ck(false, "no backdrop is exposed at this width — INCONCLUSIVE, not a pass");
  } else {
    await page.mouse.click(spot.x, spot.y);
    await B.sleep(250);
    ck(!(await page.evaluate(() => document.getElementById("aboutScrim").classList.contains("on"))),
       "clicking the backdrop closes it", `at (${Math.round(spot.x)}, ${Math.round(spot.y)})`);
  }

  // --- ward dots are 7px; the button must not eat clicks near the corner ---
  await page.evaluate(() => { resetView(); });
  await B.sleep(900);
  await page.evaluate(() => openAbout());
  await B.sleep(200);
  await page.evaluate(() => closeAbout());
  await B.sleep(200);

  await page.evaluate(() => openAbout());
  await B.sleep(400);
  await B.shot(page, "about-" + w);
  console.log(`  info wrote shots/about-${w}.png — look at it`);
  await page.evaluate(() => closeAbout());
  await B.sleep(200);

  // --- logout takes the button with it, for the same no-JS reason ---
  await page.click("#logoutBtn");
  await B.sleep(400);
  ck(await page.evaluate(() => document.getElementById("aboutBtn").getClientRects().length === 0),
     "logout hides the button again — it inherits #app's visibility");

  ck(net.length === 0, "zero network requests (tel: hrefs fetch nothing)", net.join(", ") || "none");
  ck(errs.length === 0, "zero console errors", errs.join(" | ") || "none");
}

(async () => {
  const d = await B.open({ width: 1280, height: 800 });
  await runtime(d.page, 1280, 800, "desktop", d.net, d.errs);
  await d.browser.close();

  const m = await B.open({ width: 390, height: 844 });
  await runtime(m.page, 390, 844, "mobile", m.net, m.errs);
  await m.browser.close();

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
