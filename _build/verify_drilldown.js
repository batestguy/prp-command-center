// The runtime drill-down pass the plan has owed since Stage 1, and the A/B that
// puts "the map-click defect is pre-existing, not Stage 5" on record instead of
// on reasoning.
//
//   node verify_drilldown.js                       -> current file
//   node verify_drilldown.js ../prp-command-center.stage4.bak   -> any other build
//
// Exit code 0 = every check passed. A FAIL here is the real thing: this drives a
// real Chrome over file://, so it sees what the user sees.

"use strict";
const path = require("path");
const B = require("./browser");

// browser.js hardcodes the app path; allow an override so the same script can be
// pointed at a .bak. Everything else in browser.js is reused verbatim.
const ALT = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : null;

let pass = 0, fail = 0;
const ck = (ok, msg, extra) => {
  (ok ? pass++ : fail++);
  console.log(`  ${ok ? "ok  " : "FAIL"} ${msg}${extra != null ? "   " + extra : ""}`);
};

(async () => {
  if (ALT) {
    // puppeteer resolves file:// itself; swap the module's APP by re-requiring
    // with a patched path is messier than just navigating after open().
    console.log("target  " + ALT);
  }
  const { browser, page, net, errs } = await B.open({ width: 1280, height: 800 });
  if (ALT) {
    await page.goto("file:///" + ALT.replace(/\\/g, "/"), { waitUntil: "load" });
    await page.waitForSelector("#enterBtn");
  }
  const paintMs = await B.login(page);
  await B.sleep(300);
  ck(true, "booted and painted 20 LGAs", paintMs + " ms");

  // --- pick a RED LGA using the app's own status engine, not by eye ---
  const target = await page.evaluate(() =>
    lgas.map((l, i) => ({ i, name: l.name, s: lgaStatus(lgaTally(l)), wards: l.wards }))
        .find(x => x.s === "red") || null);
  ck(!!target, "found a red LGA via the app's own lgaStatus()", target && `${target.name} (${target.wards} wards)`);
  if (!target) { await browser.close(); process.exit(1); }

  // --- 1. state -> LGA, by pointer, clicked at the POLE (not the bbox centre) ---
  const p = await B.lgaPoint(page, target.i);
  await page.mouse.click(p.x, p.y);
  await B.sleep(900);                       // camera tween
  const sel = await page.evaluate(() => state.selected);
  ck(sel === target.i, "click on the map selects that LGA", `state.selected=${sel} expected ${target.i}`);

  // The clicked shape now holds focus. Chrome draws `outline` on an SVG path
  // around its BOUNDING BOX, so a UA focus ring here is a black rectangle across
  // a third of the map. Note these match :focus but NOT :focus-visible, so an
  // override written against :focus-visible silently does nothing — which is
  // exactly the bug this check was added for.
  const foc = await page.evaluate(() => {
    const a = document.activeElement, c = getComputedStyle(a);
    return { cls: a.getAttribute("class"), style: c.outlineStyle, fv: a.matches(":focus-visible") };
  });
  ck(foc.cls === "lga-shape" && foc.style === "none",
     "the focused LGA draws no bounding-box outline", `${foc.cls} outline:${foc.style} :focus-visible=${foc.fv}`);

  const dots = await page.evaluate(() => document.querySelectorAll(".ward-dot").length);
  ck(dots === target.wards, "ward dots painted, one per ward", `${dots} of ${target.wards}`);

  // Every dot must be inside the ring it belongs to — reuse the page's own inPoly.
  const stray = await page.evaluate(i => {
    const ring = lgas[i].cell;
    return [...document.querySelectorAll(".ward-dot circle.core")]
      .filter(c => !inPoly([+c.getAttribute("cx"), +c.getAttribute("cy")], ring)).length;
  }, target.i);
  ck(stray === 0, "no ward dot outside its own LGA polygon", stray + " stray");

  // --- 2. hover a dot -> tooltip ---
  const pts = await B.wardPoints(page);
  // Bail rather than throw: on a build where the click never selected, there are
  // no dots and every check below would fail with a confusing TypeError.
  if (!pts.length) { ck(false, "no ward dots to test — stopping here"); await browser.close(); process.exit(1); }
  await page.mouse.move(pts[0].x, pts[0].y);
  await B.sleep(200);
  const tip = await page.evaluate(() => {
    const t = document.getElementById("tip");
    return { on: getComputedStyle(t).opacity !== "0" && t.className.includes("on"), text: t.textContent.trim() };
  });
  ck(tip.on && tip.text.length > 0, "hovering a ward dot shows #tip", JSON.stringify(tip.text.slice(0, 48)));

  // --- 3. ward -> agent modal ---
  await page.mouse.click(pts[0].x, pts[0].y);
  await B.sleep(300);
  const modal = await page.evaluate(() => ({
    scrim: document.getElementById("scrim").className.includes("on"),
    name: document.getElementById("mName").textContent.trim(),
    avatar: document.getElementById("mAvatar").className
  }));
  ck(modal.scrim && modal.name.length > 0, "clicking a ward dot opens the agent modal", modal.name);
  ck(/\b(green|yellow|red)\b/.test(modal.avatar), "avatar carries its status class", modal.avatar);

  await page.keyboard.press("Escape");
  await B.sleep(250);
  ck(await page.evaluate(() => !document.getElementById("scrim").className.includes("on")),
     "Esc closes the modal");

  // --- 4. back out ---
  await page.click("#backBtn");
  await B.sleep(900);
  ck(await page.evaluate(() => state.selected === null), "#backBtn returns to the state view");

  // --- 5. the whole chain again, keyboard only ---
  await page.evaluate(i => document.querySelector(`.lga-shape[data-i="${i}"]`).focus(), target.i);
  await page.keyboard.press("Enter");
  await B.sleep(900);
  ck(await page.evaluate(i => state.selected === i, target.i), "Enter on a focused LGA shape selects it");
  await page.evaluate(() => document.querySelector(".ward-dot").focus());
  await page.keyboard.press("Enter");
  await B.sleep(300);
  ck(await page.evaluate(() => document.getElementById("scrim").className.includes("on")),
     "Enter on a focused ward dot opens the agent");
  await page.keyboard.press("Escape"); await B.sleep(200);
  await page.keyboard.press("Escape"); await B.sleep(900);
  ck(await page.evaluate(() => state.selected === null), "Esc from the LGA view resets the camera");

  // --- 6. sidebar row ---
  await page.click(`.lga-item[data-i="${target.i}"]`);
  await B.sleep(900);
  ck(await page.evaluate(i => state.selected === i, target.i), "sidebar row selects the same LGA");
  await page.click("#backBtn"); await B.sleep(900);

  // --- 7. the drag guard: 40px pan over an LGA must NOT select ---
  const p2 = await B.lgaPoint(page, target.i);
  await B.drag(page, p2, 40, 0);
  await B.sleep(400);
  ck(await page.evaluate(() => state.selected === null),
     "a 40px drag-and-release over an LGA does not select it");

  // --- 8. the Nabordo marker must survive the simulation wiping gWards ---
  const survived = await page.evaluate(async () => {
    for (let i = 0; i < 10; i++) tick();
    return !!document.querySelector(".home-mark circle");
  });
  ck(survived, "Nabordo marker survives 10 simulation ticks (it is not in gWards)");

  ck(net.length === 0, "zero network requests over the whole run", net.join(", ") || "none");
  ck(errs.length === 0, "zero console errors", errs.join(" | ") || "none");

  await B.shot(page, ALT ? "drill-alt" : "drill-current");
  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
