// Stage 6 — the photo-follower cursor.
//
//   node verify_stage6.js
//
// Mostly a BROWSER harness, unlike verify_stage1..5, and deliberately so: every
// real risk in this stage is a runtime question that a string dump cannot answer.
// Does the badge eat clicks? Does the rAF loop actually stop when idle? Is the
// element genuinely ABSENT under reduced-motion, or merely invisible? Stage 5
// taught this the hard way — four stages of static tracing missed a defect a
// browser found in thirty seconds.
//
// A handful of cheap static checks run first, because a typo in the media query
// is faster to read off the source than to infer from behaviour.

"use strict";
const fs = require("fs");
const path = require("path");
const B = require("./browser");

const APP_FILE = path.resolve(__dirname, "..", "prp-command-center.html");
const APP_URL = "file:///" + APP_FILE.replace(/\\/g, "/");

let pass = 0, fail = 0;
const ck = (ok, msg, extra) => {
  (ok ? pass++ : fail++);
  console.log(`  ${ok ? "ok  " : "FAIL"} ${msg}${extra != null ? "   " + extra : ""}`);
};

const src = fs.readFileSync(APP_FILE, "utf8");

// ---------------------------------------------------------------- static
console.log("static");

ck(/^\s+12\.\s+PHOTO-FOLLOWER CURSOR\s*$/m.test(src),
   "§12 banner exists (the numbered scheme is navigation, not decoration)");

const pfcCss = (src.match(/#pfc\{[^}]*\}/) || [""])[0];
ck(/pointer-events:none/.test(pfcCss),
   "#pfc is pointer-events:none in CSS");
ck(/margin:-23px 0 0 -23px/.test(pfcCss) && /width:46px;height:46px/.test(pfcCss),
   "centring is CSS's job, so the badge size lives in exactly one place");
ck(/#scrim\.on\s*~\s*#pfc\{opacity:0\}/.test(src),
   "#pfc is hidden while the modal is open, declaratively");

// The two guards must come BEFORE createElement, or the element exists anyway.
const iife = (src.match(/\(\(\) => \{\s*if \(matchMedia\("\(prefers-reduced-motion[\s\S]*?\n\}\)\(\);/) || [""])[0];
ck(iife.length > 0, "the §12 IIFE parses out for inspection", iife.length + " chars");
const iRM = iife.indexOf("prefers-reduced-motion");
const iPC = iife.indexOf("pointer:coarse");
const iCreate = iife.indexOf("createElement");
ck(iRM > -1 && iPC > -1 && iCreate > iRM && iCreate > iPC,
   "both media guards return BEFORE createElement — absent, not hidden",
   `reduced-motion@${iRM} coarse@${iPC} < createElement@${iCreate}`);

ck(/aria-hidden/.test(iife), "the badge is aria-hidden");
ck(/translate3d/.test(iife) && !/\.style\.(left|top)\s*=/.test(iife),
   "only translate3d is written per frame — no layout-triggering left/top");
ck(/raf = 0; return;/.test(iife), "the rAF loop has a park-and-return path");
ck(/document\.addEventListener\("pointermove"/.test(iife),
   "listens on document, not #map (the SVG holds pointer capture during a drag)");
ck(!/\bconst step\b/.test(iife) && /const follow/.test(iife),
   "the loop is follow(), not a second global-shadowing step()");

// ------------------------------------------------- the portrait (Stage 10)
// Stage 6 shipped a placeholder monogram because nothing could be tied to the
// candidate. The campaign supplied the photograph; these checks guard the swap
// and, more importantly, guard the things the swap could quietly break.
console.log("\nstatic — the portrait");

const portrait = (src.match(/--portrait:url\("(data:image\/[a-z]+;base64,[^"]+)"\)/) || [])[1] || "";
ck(portrait.length > 0, "--portrait exists in :root and is a url(\"data:…\")");
ck(!/http/i.test(portrait), "the portrait embeds no http(s) reference");

const pBytes = Buffer.from(portrait.replace(/^data:image\/[a-z]+;base64,/, ""), "base64");
ck(pBytes[0] === 0xff && pBytes[1] === 0xd8 && pBytes[pBytes.length - 2] === 0xff
   && pBytes[pBytes.length - 1] === 0xd9,
   "the base64 decodes to a real, complete JPEG (SOI…EOI intact)",
   `${pBytes.length.toLocaleString()} bytes`);

// No alpha, on purpose: border-radius:50% clips the background painting area,
// so the disc is cut by the browser and the mask gen_crest.py needs is dead
// weight here. A PNG would mean either a redundant alpha channel or a much
// larger file for the same photograph.
ck(/^data:image\/jpeg;base64,/.test(portrait),
   "it is a JPEG — the disc's border-radius does the masking, so no alpha is needed");

// SOF0/SOF2 marker carries the real dimensions. 46 CSS px at DPR 3 is 138 device
// px, so anything above 144 is bytes nobody can see.
let dim = null;
for (let i = 2; i < pBytes.length - 9; ) {
  if (pBytes[i] !== 0xff) { i++; continue; }
  const m = pBytes[i + 1];
  if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
    dim = { h: pBytes.readUInt16BE(i + 5), w: pBytes.readUInt16BE(i + 7) }; break;
  }
  i += 2 + pBytes.readUInt16BE(i + 2);
}
ck(dim && dim.w === dim.h, "the portrait is square, so border-radius:50% crops it exactly",
   dim ? `${dim.w}x${dim.h}` : "could not read SOF");
ck(dim && dim.w <= 144, "and no larger than the DPR-3 ceiling for a 46px disc (144)",
   dim ? dim.w + "px" : "?");
console.log(`  info portrait ${(pBytes.length / 1024).toFixed(1)} KB raw → ${(portrait.length / 1024).toFixed(1)} KB as a data URI`);

const payload = portrait.replace(/^data:image\/[a-z]+;base64,/, "");
ck(src.split(payload).length - 1 === 1, "the encoded blob appears exactly once",
   (src.split(payload).length - 1) + "×");

// The shorthand is the trap. `background:` RESETS background-image, so the two
// layers have to be one declaration; a separate background-image line would be
// clobbered by the gradient or clobber it, depending which came last.
const bg = (pfcCss.match(/background:([^;]+);/) || [])[1] || "";
ck(/var\(--portrait\)/.test(bg) && /var\(--crest-grad\)/.test(bg),
   "#pfc layers the portrait OVER --crest-grad in one background shorthand");
ck(bg.indexOf("--portrait") < bg.indexOf("--crest-grad"),
   "…portrait first, so the gradient is the fallback layer, not the cover");
ck(/cover/.test(bg), "the photo covers the disc rather than tiling or letterboxing");
ck(!/background-image\s*:/.test(pfcCss),
   "no separate background-image declaration to fight the shorthand");
ck(/color:var\(--on-red\)/.test(pfcCss),
   "color: is still declared (Stage 4's inherited --txt trap, not the initials' leftovers)");

// The monogram is gone, and nothing writes text into the disc any more.
// Match an ASSIGNMENT, not the word: the IIFE's comment explains why nothing
// writes text into the disc, and a bare /textContent/ flagged the explanation.
ck(!/"SB"/.test(iife) && !/\.(textContent|innerHTML|innerText)\s*=/.test(iife),
   "the \"SB\" placeholder is gone and §12 writes no text into the badge");

// ---------------------------------------------------------------- runtime
(async () => {
  console.log("\nruntime — desktop");
  const { browser, page, net, errs } = await B.open({ width: 1280, height: 800 });
  await B.login(page);
  await B.sleep(300);

  ck(await page.evaluate(() => !!document.getElementById("pfc")),
     "#pfc exists on a fine-pointer desktop");

  const st = await page.evaluate(() => {
    const p = document.getElementById("pfc"), t = document.getElementById("tip");
    const cp = getComputedStyle(p), ct = getComputedStyle(t);
    return { pe: cp.pointerEvents, aria: p.getAttribute("aria-hidden"),
             zP: +cp.zIndex, zT: +ct.zIndex, pos: cp.position,
             bg: cp.backgroundImage, radius: cp.borderTopLeftRadius, text: p.textContent };
  });
  ck(st.pe === "none", "computed pointer-events is none", st.pe);
  ck(st.aria === "true", "computed aria-hidden is true", st.aria);
  ck(st.pos === "fixed", "position:fixed, so it does not scroll with a panel", st.pos);
  ck(st.zP < st.zT, "#pfc stacks BELOW #tip, so it can never cover the tooltip",
     `#pfc ${st.zP} < #tip ${st.zT}`);
  ck(/^url\("?data:image\/jpeg/.test(st.bg) && /linear-gradient/.test(st.bg),
     "the portrait actually resolves and paints, with the gradient still beneath it",
     st.bg.slice(0, 34) + "… + " + (st.bg.match(/linear-gradient\([^)]*\)/) || ["?"])[0].slice(0, 24) + "…");
  ck(st.radius === "50%" || /^23px/.test(st.radius),
     "the disc is still round — which is what crops the square photo", st.radius);
  ck(st.text === "", "the badge carries no text node now the face paints", JSON.stringify(st.text));

  // --- it actually follows ---
  await page.mouse.move(300, 300);
  await B.sleep(60);
  const early = await page.evaluate(() => document.getElementById("pfc").style.transform);
  await page.mouse.move(900, 600, { steps: 12 });
  await B.sleep(700);
  const settled = await page.evaluate(() => {
    const p = document.getElementById("pfc");
    // Chrome normalises the serialised value to "translate3d(9.9px, 9.9px, 0px)"
    // — with spaces after the commas, which is not how §12 writes it.
    const m = /translate3d\(\s*([-\d.]+)px,\s*([-\d.]+)px/.exec(p.style.transform) || [];
    return { x: +m[1], y: +m[2], on: p.classList.contains("on"), op: getComputedStyle(p).opacity };
  });
  ck(early.length > 0 && settled.x > 890 && settled.x < 935 && settled.y > 590 && settled.y < 635,
     "the badge converges on the pointer (+22px trail offset)",
     `(${settled.x.toFixed(1)}, ${settled.y.toFixed(1)}) for cursor (900, 600)`);
  ck(settled.on && +settled.op > .5, "it is visible once the pointer has been seen", "opacity " + settled.op);

  // --- THE check: does the rAF loop actually park when idle? ---
  // requestAnimationFrame is called unqualified inside the IIFE, so it resolves
  // against window at CALL time — patching it now is picked up by the next call.
  // Nothing else in the app uses rAF outside a camera tween, so an idle count
  // above ~2 means the loop is spinning forever and contending with step().
  await page.evaluate(() => {
    window.__raf = 0;
    const orig = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = cb => { window.__raf++; return orig(cb); };
  });
  await B.sleep(900);                                  // idle, pointer stationary
  const idle = await page.evaluate(() => window.__raf);
  ck(idle <= 2, "the rAF loop PARKS when idle (does not contend with step())",
     idle + " rAF calls in 900ms of stillness");

  await page.mouse.move(500, 400, { steps: 8 });
  await B.sleep(400);
  const woke = await page.evaluate(() => window.__raf);
  ck(woke > idle + 5, "and it restarts on the next pointermove", `${idle} -> ${woke}`);

  // --- the click-through check: this is what pointer-events:none is FOR ---
  const target = await page.evaluate(() =>
    lgas.map((l, i) => ({ i, s: lgaStatus(lgaTally(l)) })).find(x => x.s === "red").i);
  const p = await B.lgaPoint(page, target);
  await page.mouse.move(p.x, p.y); await B.sleep(250);   // park the badge ON the LGA
  await page.mouse.click(p.x, p.y);
  await B.sleep(900);
  ck(await page.evaluate(i => state.selected === i, target),
     "an LGA still selects with the badge parked on it");

  const pts = await B.wardPoints(page);
  ck(pts.length > 0, "ward dots painted", pts.length + " dots");
  await page.mouse.move(pts[0].x, pts[0].y); await B.sleep(250);
  await page.mouse.click(pts[0].x, pts[0].y);
  await B.sleep(300);
  ck(await page.evaluate(() => document.getElementById("scrim").classList.contains("on")),
     "a 7px ward dot still opens its agent with the badge sitting on it");

  // WAIT for the fade, do not sleep past it. #pfc carries transition:opacity .22s,
  // so the fixed 300ms sleep above left only 80ms of margin -- and under load (eight
  // Chrome instances back to back) the transition starts late and the read lands
  // mid-fade at ~0.86. That produced an intermittent FAIL on a rule that is provably
  // correct: `#scrim.on ~ #pfc` outranks `#pfc.on` (0,2,1,0 vs 0,1,1,0) and #pfc
  // really is a later sibling. Poll to settled instead, and report the last value
  // seen so that a genuine regression still reads as one.
  let op = "?";
  for (let i = 0; i < 25 && op !== "0"; i++) {
    op = await page.evaluate(() => getComputedStyle(document.getElementById("pfc")).opacity);
    if (op !== "0") await B.sleep(40);
  }
  ck(op === "0", "the badge hides while the modal is open", "settled opacity " + op);
  await page.keyboard.press("Escape"); await B.sleep(300);

  await B.shot(page, "s6-follower");

  // The face has to be RECOGNISABLE at 46px, and that is not assertable — it is
  // a judgement. So render the disc at 4x and leave a crop on disk to be looked
  // at, rather than pretending a pixel count settles it.
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 4 });
  await page.mouse.move(600, 400, { steps: 6 }); await B.sleep(600);
  const box = await page.evaluate(() => {
    const r = document.getElementById("pfc").getBoundingClientRect();
    return { x: Math.round(r.x) - 4, y: Math.round(r.y) - 4, width: 54, height: 54 };
  });
  const fs2 = require("fs");
  fs2.mkdirSync(B.SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(B.SHOTS, "s6-portrait-4x.png"), clip: box });
  console.log("  info wrote shots/s6-portrait-4x.png — judge the face at 46px from THIS");
  await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 1 });

  ck(net.length === 0, "zero network requests — the badge added no asset", net.join(", ") || "none");
  ck(errs.length === 0, "zero console errors", errs.join(" | ") || "none");

  // --- absent, not hidden ---
  console.log("\nruntime — reduced motion");
  const rm = await browser.newPage();
  await rm.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await rm.goto(APP_URL, { waitUntil: "load" });
  await rm.waitForSelector("#enterBtn");
  await rm.click("#enterBtn"); await B.sleep(600);
  await rm.mouse.move(400, 400, { steps: 6 }); await B.sleep(300);
  ck(await rm.evaluate(() => document.getElementById("pfc") === null),
     "#pfc is ABSENT from the DOM under prefers-reduced-motion:reduce");
  await rm.close();

  console.log("\nruntime — coarse pointer");
  const tp = await browser.newPage();
  await tp.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 });
  await tp.goto(APP_URL, { waitUntil: "load" });
  await tp.waitForSelector("#enterBtn");
  const coarse = await tp.evaluate(() => matchMedia("(pointer:coarse)").matches);
  await tp.click("#enterBtn"); await B.sleep(600);
  if (!coarse) {
    // Report rather than fake it. hasTouch does not always flip the `pointer`
    // media feature in headless Chrome; if it did not, this check proved nothing
    // and saying so is worth more than a green tick.
    ck(false, "could not emulate a coarse pointer — this check is INCONCLUSIVE, not a pass",
       "matchMedia('(pointer:coarse)') = false under hasTouch:true");
  } else {
    ck(await tp.evaluate(() => document.getElementById("pfc") === null),
       "#pfc is ABSENT from the DOM under (pointer:coarse)");
  }
  await tp.close();

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
