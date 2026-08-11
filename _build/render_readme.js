// Throwaway: render the six screenshots the published README embeds. Not a gate
// — it asserts nothing and always exits 0, the same shape as render_stage5.js and
// render_mapkey.js. The gates are the eleven verify_*.js.
//
// Output is ../docs/img/, which SHIPS, unlike shots/. That is the whole reason
// this file exists rather than reusing the harness frames: shots/ is regenerable
// debris at four widths, and the README needs a curated six.
//
// It prints the measured size of every frame, because a README image that is
// silently 3× the intended pixels is a slow front page and nothing says so.
//
// Two things here are deliberate and easy to "simplify" wrongly:
//
//   - The drill-down LGA is chosen AT RUNTIME by the app's own
//     lgaStatus(lgaTally(l)), preferring red then yellow. Status is derived from
//     the clock, so a hardcoded index renders whatever colour that LGA happens to
//     be today — and an all-green board is precisely not the product's claim.
//   - It clicks lgaPoint(), never an element handle. Real Bauchi LGAs are concave
//     and a bounding-box centre lands in a NEIGHBOUR; see _build/README.md.
//
// Note the hero is the STATE view, which draws no ward dots — drawWards() returns
// early when nothing is selected. The 212 dots appear one LGA at a time, which is
// what lga-drilldown.png is for. Do not caption the hero as "212 dots".

"use strict";
const { open, login, lgaPoint, wardPoints, sleep } = require("./browser");
const fs = require("fs");
const path = require("path");

const OUT = path.resolve(__dirname, "..", "docs", "img");

async function frame(page, name, clip) {
  fs.mkdirSync(OUT, { recursive: true });
  const file = path.join(OUT, name + ".png");
  await page.screenshot(clip ? { path: file, clip } : { path: file });
  const kb = (fs.statSync(file).size / 1024).toFixed(0);
  const box = clip ? `${Math.round(clip.width)}x${Math.round(clip.height)} (crop)`
                   : `${page.viewport().width}x${page.viewport().height}`;
  console.log(`  ${name.padEnd(16)} ${box.padEnd(20)} ${kb} KB`);
  return file;
}

// Toasts are transient and fire off the 7s tick, so which frame catches one is
// pure luck — and the first run's luck was bad: a "has gone dark" toast covered a
// call-list row in right-panel and the map key in mobile. Clearing it picks a
// moment when none is showing; it does not hide anything the app does. Call this
// IMMEDIATELY before a screenshot — ticks are 7s apart, so the window is wide.
const clearToasts = page =>
  page.evaluate(() => { document.getElementById("toasts").textContent = ""; });

const rectOf = (page, id) => page.evaluate(sel => {
  const b = document.getElementById(sel).getBoundingClientRect();
  return { x: b.x, y: b.y, width: b.width, height: b.height };
}, id);

(async () => {
  const { browser, page, net, errs } = await open({ width: 1280, height: 800 });

  // ---- login.png — before enter(), so the crest, the rotating motto and the
  // .demo-note honesty line are all on screen. Nothing has rendered yet.
  console.log("\nrendering into docs/img/");
  await sleep(600);
  await frame(page, "login");

  // ---- hero-state.png — the whole state, 20 LGAs coloured by majority vote.
  await login(page);
  await sleep(1200);                       // let the entry tween and first tick settle

  // Park the follower badge in the map's dead letterbox column. login() clicks the
  // CENTRED Enter button, and that click is a pointermove, so the disc otherwise
  // parks mid-map — over Bauchi LGA, in the one frame whose whole subject is the
  // board. Bauchi is tall and narrow (aspect 0.737) in a wide column, so at 1280
  // there are ~147px dead columns either side; a 46px disc at x+40 clears the
  // geometry at every y. Mid-height, not the corner, because the corner holds the
  // "State view" button once an LGA is selected.
  const parkBadge = async () => {
    const b = await rectOf(page, "map");
    await page.mouse.move(b.x + 40, b.y + b.height * 0.5);
    await sleep(500);
  };
  await parkBadge();
  await frame(page, "hero-state");

  // ---- lga-drilldown.png — a red LGA if today has one, else yellow.
  const pick = await page.evaluate(() => {
    const rank = { red: 0, yellow: 1, green: 2 };
    const scored = lgas.map((l, i) => ({ i, name: l.name, s: lgaStatus(lgaTally(l)) }));
    scored.sort((a, b) => rank[a.s] - rank[b.s]);
    return scored[0];
  });
  console.log(`\n  drill-down LGA chosen at runtime: ${pick.name} (${pick.s})`);

  const pt = await lgaPoint(page, pick.i);
  await page.mouse.move(pt.x, pt.y);
  await page.mouse.down();
  await page.mouse.up();
  await sleep(1100);                       // tweenTo() + drawWards()

  // Same park. #pfc has pointer-events:none so it cannot select anything, but it
  // is a 46px disc and it should not sit on a ward dot in the frame whose subject
  // is the ward dots.
  await parkBadge();
  await frame(page, "lga-drilldown");

  // ---- agent-modal.png — a live call. Prefer a red agent in the selected LGA.
  const agentId = await page.evaluate(i => {
    const a = agents.find(x => x.lgaIndex === i && statusOf(x) === "red")
           || agents.find(x => x.lgaIndex === i);
    openAgent(a.id);
    return a.id;
  }, pick.i);
  await sleep(400);
  await page.click("#startCall");
  await sleep(5600);                       // timer should read 00:05
  const timer = await page.evaluate(() =>
    document.getElementById("timer").textContent.trim());
  await frame(page, "agent-modal");
  console.log(`  call timer reads ${timer}  (want 00:05 — a still frame must show it running)`);

  // Leave no running call behind: end it, then close.
  await page.click("#endCall");
  await sleep(300);
  await page.click("#closeModal");
  await sleep(300);

  // ---- right-panel.png — back at state level, where the panel carries the
  // executive summary rather than one LGA. Rendered in a TALLER window so the
  // crop reaches the feed; .panel-body scrolls, so at 800px the bottom blocks
  // are simply not in the frame.
  await page.evaluate(() => resetView());
  await sleep(1000);
  await page.setViewport({ width: 1280, height: 1200 });
  await sleep(700);
  const rp = await rectOf(page, "rightPanel");
  await clearToasts(page);
  await frame(page, "right-panel", {
    x: Math.round(rp.x), y: Math.round(rp.y),
    width: Math.round(rp.width), height: Math.round(rp.height)
  });

  // ---- mobile.png — 390x844, the tab bar visible with the map selected.
  //
  // RELOAD first, and that is not tidiness. By this point the simulation has been
  // ticking for ~30s and enough agents have "reported" to walk the board toward
  // uniform green — the first run got here with 2 amber LGAs and no red, which is
  // precisely the board the README must not lead with. The seeded mulberry32
  // makes every reload produce the SAME distribution as the hero, so this restores
  // the honest starting picture rather than staging a flattering one.
  // hasTouch, and that is a correctness point rather than realism theatre. #pfc is
  // built by an IIFE that returns BEFORE createElement under (pointer:coarse), so
  // on an actual phone the follower disc does not exist. The first run shot it with
  // a fine pointer and the badge sat on the map over Bogoro — a mobile frame
  // showing a feature mobile does not have. The reload is what applies it: the
  // IIFE runs once, at load.
  await page.setViewport({ width: 390, height: 844, hasTouch: true });
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector("#enterBtn");
  await login(page);
  await sleep(1100);
  await page.evaluate(() => showTab("mapPanel"));
  await sleep(700);
  await clearToasts(page);
  await frame(page, "mobile");

  // Report, do not assume — hasTouch is not guaranteed to flip the media feature.
  const m = await page.evaluate(() => ({
    coarse: matchMedia("(pointer:coarse)").matches,
    pfc: !!document.getElementById("pfc")
  }));
  console.log(`  (pointer:coarse)=${m.coarse}  #pfc present=${m.pfc}` +
              (m.coarse && !m.pfc ? "  — matches a real phone"
                                  : "  — CHECK THE FRAME, badge may be visible"));

  // The same two listeners every harness inherits. This is not a gate, so they
  // are reported rather than asserted — but a render that touched the network
  // would be worth knowing about immediately.
  console.log(`\nnetwork  ${net.length} non-inline request(s)  ${net.length ? "SEE ABOVE\n  " + net.join("\n  ") : "OK"}`);
  console.log(`console  ${errs.length} error(s)  ${errs.length ? "SEE ABOVE\n  " + errs.join("\n  ") : "OK"}`);
  console.log("\nNow LOOK at all six. A green run has already hidden a button eating another button's clicks.");
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
