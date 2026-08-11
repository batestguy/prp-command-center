// Throwaway: screenshot the app so Stage 5 can be judged by eye rather than by
// string match. Not a gate — it asserts nothing and always exits 0. The gate is
// verify_stage5.js; this is the "let me see it" companion.
//
// Five frames, chosen for the three open Stage 5 questions:
//   login     — the 60px roundel crest, opaque, at its largest
//   state     — the watermark BEHIND the map at 7%, and the header crest at 34px
//   crest     — a 3x crop of the header crest alone; 34px legibility is the call
//               the plan explicitly deferred to a browser
//   toro      — drilled into Toro, where the Nabordo home-ward ring lives
//   toro-zoom — same, zoomed in, to check the ring's calc(var(--k)) sizing holds
//   mobile    — 390x844, the #tabs layout

"use strict";
const { open, login, lgaPoint, shot, sleep } = require("./browser");

(async () => {
  const { browser, page, net, errs } = await open({ width: 1280, height: 800, headless: true });

  console.log("shot  " + await shot(page, "s5-login"));
  const ms = await login(page);
  await sleep(400);
  console.log("shot  " + await shot(page, "s5-state") + `   (painted in ${ms} ms)`);

  // The header crest at its real 34px, cropped and left for me to Read. Chrome
  // screenshots at CSS pixels, so deviceScaleFactor is what buys the detail —
  // it does NOT change how big the crest is on the user's screen.
  const box = await page.evaluate(() => {
    const r = document.querySelector("header .crest").getBoundingClientRect();
    return { x: r.x - 6, y: r.y - 6, width: r.width + 12, height: r.height + 12 };
  });
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 4 });
  await sleep(200);
  console.log("shot  " + await shot(page, "s5-crest-34px") + `   (${box.width}x${box.height} css px @4x)`);
  await page.screenshot({ path: require("path").join(__dirname, "shots", "s5-crest-34px.png"), clip: box });
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });
  await sleep(200);

  // Toro carries the Nabordo marker. Find it by name, not by index.
  const ti = await page.evaluate(() => lgas.findIndex(l => l.name === "Toro"));
  if (ti < 0) throw new Error("no Toro — the marker cannot be checked");
  const p = await lgaPoint(page, ti);
  await page.mouse.click(p.x, p.y);
  await sleep(900);   // camera tween
  console.log("shot  " + await shot(page, "s5-toro") + `   (clicked ${p.name} at its pole)`);

  const zoomed = await page.evaluate(() => {
    // Zoom the camera onto the home ring itself so the calc(px * var(--k))
    // sizing is exercised at a scale the state view never reaches.
    const g = document.querySelector(".home-mark circle");
    if (!g) return null;
    const cx = +g.getAttribute("cx"), cy = +g.getAttribute("cy");
    view.w = W * 0.14; view.h = H * 0.14;
    view.x = cx - view.w / 2; view.y = cy - view.h / 2;
    applyView();
    return { cx, cy, k: view.w / W };
  });
  await sleep(300);
  console.log("shot  " + await shot(page, "s5-toro-zoom") +
              (zoomed ? `   (home ring at ${zoomed.cx.toFixed(0)},${zoomed.cy.toFixed(0)}, k=${zoomed.k.toFixed(3)})`
                      : "   NO .home-mark FOUND"));

  // Reset the camera the zoom frame forced, or the mobile shot is a zoomed map
  // rather than the #tabs layout at rest — which is the only thing it exists for.
  await page.evaluate(() => resetView());
  await sleep(900);
  await page.setViewport({ width: 390, height: 844 });
  await sleep(600);
  console.log("shot  " + await shot(page, "s5-mobile"));

  console.log(`\nnetwork  ${net.length} non-inline request(s)  ${net.length ? "FAIL\n  " + net.join("\n  ") : "OK"}`);
  console.log(`console  ${errs.length} error(s)  ${errs.length ? "FAIL\n  " + errs.join("\n  ") : "OK"}`);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
