// Throwaway: screenshot the map key strip so it can be judged by eye. Not a gate
// — it asserts nothing and always exits 0. The gate is verify_stage9.js; this is
// the "let me see it" companion, and the reason it exists is that the last two
// defects in this file both passed every harness and were found by looking.
//
// Widths are the four verify_stage9.js asserts the no-LGA-under-the-key
// invariant at, and each is here for a different reason:
//   1280 — the wide desktop case, where the sidebars widen to 340/380
//   1024 — the OTHER desktop target: narrower map column, so the strip wraps to
//          two rows and is at its tallest (84px). #zoomHint's clearance is
//          decided here, not at 1280
//    500 — single-panel, and almost exactly Bauchi's aspect (0.737), so the map
//          nearly fills the panel and there is no dead corner to hide in. This
//          is where the old floating legend covered Bogoro 80%
//    390 — the mobile target, where #aboutBtn shares the corner with #mapCredit
//
// Two frames per width: the whole window, and a crop of the strip with the
// bottom of the map above it — the crop is the one to actually look at. What to
// check by eye: Bogoro, Dass and Tafawa Balewa are all fully visible (they are
// the LGAs the floating legend used to cover), and the strip reads as part of
// the panel rather than a footer bolted onto it.

"use strict";
const { open, login, shot, sleep, SHOTS } = require("./browser");
const path = require("path");

const WIDTHS = [[1280, 800], [1024, 768], [500, 844], [390, 844]];

(async () => {
  const { browser, page, net, errs } = await open({ width: 1280, height: 800 });
  await login(page);
  await sleep(700);

  for (const [w, h] of WIDTHS) {
    await page.setViewport({ width: w, height: h });
    await sleep(400);
    // Below 960px one panel fills the viewport, so the map has to be selected or
    // the frame is a screenshot of the LGA list.
    if (w <= 960) { await page.evaluate(() => showTab("mapPanel")); await sleep(500); }
    await sleep(300);

    console.log("shot  " + await shot(page, `key-${w}-full`));

    const g = await page.evaluate(() => {
      const r = id => { const b = document.getElementById(id).getBoundingClientRect();
        return { x: b.x, y: b.y, w: b.width, h: b.height }; };
      return { panel: r("mapPanel"), map: r("map"), legend: r("legend") };
    });
    // The strip plus the bottom ~38% of the map: enough of Bauchi South to see
    // whether anything is still being covered, without shrinking the strip to
    // nothing in the frame.
    await page.screenshot({
      path: path.join(SHOTS, `key-${w}-strip.png`),
      clip: { x: Math.round(g.panel.x),
              y: Math.round(g.map.y + g.map.h * 0.62),
              width: Math.round(g.panel.w),
              height: Math.round(g.map.h * 0.38 + g.legend.h + 4) }
    });
    console.log(`shot  key-${w}-strip.png   (strip ${Math.round(g.legend.h)}px` +
                ` in a ${Math.round(g.map.w)}x${Math.round(g.map.h)} map)`);
  }

  console.log(`\nnetwork  ${net.length} non-inline request(s)  ${net.length ? "FAIL\n  " + net.join("\n  ") : "OK"}`);
  console.log(`console  ${errs.length} error(s)  ${errs.length ? "FAIL\n  " + errs.join("\n  ") : "OK"}`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
