// Stage 7 — content: the bilingual STR table, the login-card motto rotation,
// the Mujaddadi brand line, and the dossier.
//
//   node verify_stage7.js
//
// The static half is cheap and catches the two things a browser reads right past:
// an em-dash where the spec says en-dash (visually near-identical, and how the file
// drifted in the first place), and an invented Hausa word.
//
// The runtime half is the stage. "Clear the interval in enter()" is the one line of
// Stage 7 that can rot silently — a stray 6-second write to a hidden node costs
// nothing visible and would never be noticed. So it is MEASURED with a
// MutationObserver on .motto, not inferred from reading clearInterval in the source,
// on the same principle as Stage 6's rAF-park count.
//
// This harness sleeps ~30s in total. That is the price of proving a 6s interval
// really stopped; there is no shortcut that does not also weaken the check.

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

// --- the dash. U+2013 EN DASH, not U+2014 EM DASH. ---
const BLUEPRINT = "Bauchi Peoples Redemption – Rescue & Rebuild";
const mottoArr = (src.match(/const MOTTOS = \[([\s\S]*?)\];/) || [])[1] || "";
ck(mottoArr.includes(`"${BLUEPRINT}"`),
   "MOTTOS[0] is the blueprint line with an EN DASH (U+2013)",
   mottoArr.includes("—") ? "found U+2014 EM DASH instead" : "U+2013");
ck(!/class="motto"[^>]*>[^<]*—/.test(src),
   "the login-card markup no longer carries the em-dash it shipped with");

const SLOGANS = ["Redemption for Every Nigerian", "Justice · Equality · Democracy",
                 "People's Power · National Unity", "Victory To The People"];
ck(SLOGANS.every(s => mottoArr.includes(s)),
   "all four real PRP slogans (prpng.org, sourced in Stage 5) are present",
   SLOGANS.filter(s => !mottoArr.includes(s)).join(", ") || "4/4");

// --- the hard constraint that sits three lines from an edited block ---
ck(src.includes("Demonstration build. Any credentials are accepted and no data leaves this device."),
   "the .demo-note honesty line is still verbatim");

// --- STR: two groups, and the split between them is the point ---
//
// Until Stage 10 this block asserted the triad carried NO ha:, because none had
// been supplied and inventing three words was the regression to stop. The user
// then instructed us to choose them. The guard is INVERTED, not deleted: it now
// pins the exact three strings byte-for-byte, so a later drive-by "improvement"
// to the Hausa still has to be a deliberate edit here as well as in the app.
//
// SUPPLIED and CHOSEN stay separate tables on purpose. The distinction — whose
// words these are — is the thing a Hausa-speaking reviewer needs, and it would
// evaporate the moment they were merged into one list of eight.
const strBlock = (src.match(/const STR = \{([\s\S]*?)\n\};/) || [])[1] || "";
const SUPPLIED = { ward:"Unguwa", lga:"Karamar Hukuma", paid:"An biya",
                   partial:"Rabin biya", unpaid:"Ba a biya ba" };
ck(Object.entries(SUPPLIED).every(([k, v]) =>
     new RegExp(`${k}:\\s*\\{[^}]*ha:"${v.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}"`).test(strBlock)),
   "all five campaign-supplied Hausa terms are wired into STR");
const CHOSEN = { reporting:"Yana kai rahoto", atrisk:"Ya yi shiru",
                 critical:"Mawuyacin hali" };
ck(Object.entries(CHOSEN).every(([k, v]) =>
     new RegExp(k + ':\\s*\\{[^}]*ha:"' + v + '"').test(strBlock)),
   "the status triad carries exactly the three CHOSEN words, byte-exact",
   Object.values(CHOSEN).join(" · "));
// Chosen is not supplied, and the source has to keep saying so. DATA-SOURCES.md
// §6 carries the same split; this is the copy that cannot drift out of the file.
ck(/chosen, not supplied/i.test(strBlock),
   "…and the table still marks them as chosen rather than campaign-supplied");
ck(!/ha:\s*""/.test(strBlock), "no STR entry has an empty ha: placeholder");

// --- the triad renders from ONE place ---
// #mStatus is written by openAgent() AND by refresh(). While each carried its own
// green/yellow/red ternary, converting one and missing the other showed the label
// on open and silently reverted it on the next 7s tick — visible for seconds, then
// gone, with nothing in the source reading as wrong. The duplication was deleted,
// so these checks guard its absence rather than its consistency.
ck(/const STATUS_KEY = \{[^}]*green:"reporting"[^}]*yellow:"atrisk"[^}]*red:"critical"[^}]*\}/.test(src),
   "STATUS_KEY maps each status to its STR key in one place");
ck(!/\?\s*"Reporting"\s*:/.test(src),
   "no hardcoded Reporting/At risk/Critical ternary survives");
const mSites = (src.match(/st\.innerHTML = bi\(STATUS_KEY\[s\]\)/g) || []).length;
ck(mSites === 2, "both #mStatus write sites go through bi(STATUS_KEY[s])", mSites + " sites");
ck(!/#mStatus[\s\S]{0,200}?textContent/.test(src) && !/st\.textContent/.test(src),
   "…via innerHTML, since bi() returns markup that textContent would print raw");

// --- the interval, both halves ---
const enterFn = (src.match(/function enter\(\)\{[\s\S]*?\n\}/) || [""])[0];
ck(/stopMottos\(\)/.test(enterFn), "enter() stops the motto rotation");
const logoutFn = (src.match(/logoutBtn"\)\.addEventListener\("click"[\s\S]*?\n\}\);/) || [""])[0];
ck(/startMottos\(\)/.test(logoutFn),
   "the logout handler restarts it (without this the motto freezes after one logout)");
// Note the media query's own closing paren before the quote: matchMedia("(…reduce)")
ck(/prefers-reduced-motion:reduce\)"\)\.matches\) return/.test(
     (src.match(/function startMottos\(\)\{[\s\S]*?\n\}/) || [""])[0]),
   "startMottos() returns early under reduced motion — no rotation at all, not a faster one");

// --- the selector collision ---
ck(/\.brand > span\{/.test(src) && !/[^>]\s\.brand span\{/.test(src),
   "the brand tagline uses the CHILD combinator, so the nested lang=ha span is not caught");

// --- the dossier must not duplicate the emblem blob ---
const emblemBlob = (src.match(/--prp-emblem:\s*url\("data:image\/png;base64,([A-Za-z0-9+/=]{60})/) || [])[1];
ck(!!emblemBlob && src.split(emblemBlob).length - 1 === 1,
   "the PRP emblem blob still appears exactly once (dossier uses the token)",
   emblemBlob ? (src.split(emblemBlob).length - 1) + " occurrence(s)" : "token not found");
ck(/\.ds-crest\{[^}]*var\(--prp-emblem\)/.test(src), ".ds-crest paints from the token");

// ---------------------------------------------------------------- runtime
(async () => {
  console.log("\nruntime — desktop");
  const { browser, page, net, errs } = await B.open({ width: 1280, height: 800 });

  // Count writes to .motto rather than trusting the source. resetMotto() zeroes the
  // counter so the same observer serves the before/after/logout phases.
  await page.evaluate(() => {
    window.__m = 0;
    new MutationObserver(() => window.__m++)
      .observe(document.getElementById("motto"), { childList: true, characterData: true, subtree: true });
  });
  const count = () => page.evaluate(() => window.__m);
  const reset = () => page.evaluate(() => { window.__m = 0; });

  const first = await page.evaluate(() => document.getElementById("motto").textContent.trim());
  ck(first === "Bauchi Peoples Redemption – Rescue & Rebuild",
     "the card opens on the blueprint line, en-dash and all", JSON.stringify(first));

  await B.sleep(7200);                                   // one 6s dwell + slack
  const rotated = await count();
  ck(rotated > 0, "the motto rotates before login", rotated + " writes in 7.2s");
  const second = await page.evaluate(() => document.getElementById("motto").textContent.trim());
  ck(second !== first, "and the text actually changed", JSON.stringify(second));

  // --- THE check: does enter() really stop it? ---
  await B.login(page);
  await reset();
  await B.sleep(8000);                                   // > one full dwell
  const afterLogin = await count();
  ck(afterLogin === 0, "the rotation STOPS after login (interval cleared in enter())",
     afterLogin + " writes in 8s of being logged in");

  // --- and does logout bring it back? ---
  await page.click("#logoutBtn");
  await reset();
  await B.sleep(7200);
  const afterLogout = await count();
  ck(afterLogout > 0, "and it restarts on logout, so the card is not frozen",
     afterLogout + " writes in 7.2s");

  await B.shot(page, "s7-login");
  await B.login(page);
  await B.sleep(300);

  // --- Hausa is real, not an empty span ---
  const ha = await page.evaluate(() => [...document.querySelectorAll('[lang="ha"]')]
    .map(e => ({ t: e.textContent.trim(), sib: (e.parentElement.textContent || "").trim() })));
  ck(ha.length > 0, "lang=ha spans are present", ha.length + " spans");
  ck(ha.every(h => h.t.length > 0), "every lang=ha span has text",
     ha.filter(h => !h.t).length + " empty");
  ck(ha.every(h => h.t !== h.sib), "no lang=ha span merely repeats its English sibling");

  // --- the brand line ---
  ck(await page.evaluate(() => {
       const s = [...document.querySelectorAll('.brand [lang="ha"]')][0];
       return !!s && s.textContent === "Mujaddadi" && s.offsetParent !== null;
     }), "Mujaddadi shows in the header at 1280px");

  // --- the dossier ---
  const d = await page.evaluate(() => {
    const el = document.querySelector("details.dossier");
    return { exists: !!el, open: el && el.open, h: el ? el.getBoundingClientRect().height : 0 };
  });
  ck(d.exists, "the dossier block exists");
  ck(d.exists && !d.open, "it is CLOSED on load — reference material, not a monitoring surface");
  ck(d.h > 0 && d.h < 90, "closed, it costs almost no panel height", Math.round(d.h) + "px");

  await page.evaluate(() => document.querySelector("details.dossier summary").focus());
  await page.keyboard.press("Enter");
  await B.sleep(250);
  ck(await page.evaluate(() => document.querySelector("details.dossier").open),
     "it opens from the keyboard (native <details> semantics preserved)");
  ck(await page.evaluate(() => {
       const t = document.querySelector(".ds-body").textContent;
       return t.includes("National Security") && t.includes("Nabordo")
           && t.includes("Aminu Kano") && t.includes("1978");
     }), "the body carries the verified biography, not filler");

  // --- the modal's bilingual location line ---
  // Ward dots only exist once an LGA is selected. Click the POLE, never the bbox
  // centre — real Bauchi LGAs are concave (see _build/README.md).
  const target = await page.evaluate(() =>
    lgas.map((l, i) => ({ i, s: lgaStatus(lgaTally(l)) })).find(x => x.s === "red").i);
  const lp = await B.lgaPoint(page, target);
  await page.mouse.click(lp.x, lp.y);
  await B.sleep(900);
  const pts = await B.wardPoints(page);
  ck(pts.length > 0, "ward dots painted for the modal check", pts.length + " dots");
  await page.mouse.click(pts[0].x, pts[0].y);
  await B.sleep(350);
  const loc = await page.evaluate(() => {
    const e = document.getElementById("mLoc"), p = document.getElementById("mPay");
    return { txt: e.textContent, ha: e.querySelectorAll('[lang="ha"]').length,
             html: e.innerHTML, pay: p.textContent.trim() };
  });
  ck(loc.ha === 2, "#mLoc carries both Unguwa and Karamar Hukuma", loc.ha + " lang=ha spans");
  ck(/Unguwa/.test(loc.txt) && /Karamar Hukuma/.test(loc.txt),
     "…with the expected words", JSON.stringify(loc.txt.slice(0, 60)));
  // innerHTML site now — a ward name with a quote in it must not break out.
  ck(!/<script|onerror=/i.test(loc.html), "#mLoc escapes its interpolated ward/LGA names");
  ck(/An biya|Rabin biya|Ba a biya ba/.test(loc.pay),
     "the stipend pill reads in Hausa too", JSON.stringify(loc.pay));

  // --- the status pill, Stage 10's one new Hausa site ---
  // Status is DERIVED from lastReport, so forcing each of the three is a matter
  // of moving the clock backwards on the open agent — legitimate, and it persists
  // nothing. Do all three, because the pill is the widest of the four Hausa sites
  // and "Critical Mawuyacin hali" is the longest string the modal will ever show.
  const AGES = [["green", 1], ["yellow", 30], ["red", 60]];
  for (const [want, hrs] of AGES) {
    const got = await page.evaluate(h => {
      state.activeAgent.lastReport = Date.now() - h * 3600e3;
      refresh();                                   // the SECOND write site
      const el = document.getElementById("mStatus");
      return { cls: el.className, ha: el.querySelectorAll('[lang="ha"]').length,
               txt: el.textContent.trim(),
               over: el.scrollWidth > el.clientWidth + 1 };
    }, hrs);
    ck(got.cls.includes(want) && got.ha === 1,
       `#mStatus is bilingual as ${want}, and still is AFTER refresh()`,
       JSON.stringify(got.txt));
    ck(!got.over, `…and does not overflow its pill at 1280`, got.txt.length + " chars");
  }
  await page.keyboard.press("Escape"); await B.sleep(250);

  await B.shot(page, "s7-dossier");

  // --- mobile: the outer tagline hides, and nothing leaks ---
  await page.setViewport({ width: 390, height: 844 });
  await B.sleep(400);
  ck(await page.evaluate(() => {
       const outer = document.querySelector(".brand > span");
       return getComputedStyle(outer).display === "none";
     }), "the brand tagline still collapses at 390px");

  // 390 is where the pill is actually at risk: the modal grid narrows and the
  // Hausa nearly doubles the label. Reopen and force the longest of the three.
  const pts2 = await B.wardPoints(page);
  if (pts2.length) {
    await page.mouse.click(pts2[0].x, pts2[0].y); await B.sleep(300);
    const narrow = await page.evaluate(() => {
      state.activeAgent.lastReport = Date.now() - 60 * 3600e3;
      refresh();
      const el = document.getElementById("mStatus"), c = el.parentElement;
      return { txt: el.textContent.trim(), over: el.scrollWidth > el.clientWidth + 1,
               spill: el.getBoundingClientRect().right > c.getBoundingClientRect().right + 1 };
    });
    ck(!narrow.over && !narrow.spill,
       "the longest status pill fits its cell at 390 too", JSON.stringify(narrow.txt));
    await B.shot(page, "s7-pill-390");
    await page.keyboard.press("Escape"); await B.sleep(200);
  } else {
    ck(false, "could not reopen a ward at 390 — the pill width check is INCONCLUSIVE");
  }
  await B.shot(page, "s7-mobile");

  ck(net.length === 0, "zero network requests", net.join(", ") || "none");
  ck(errs.length === 0, "zero console errors", errs.join(" | ") || "none");

  // --- reduced motion: the rotation never starts ---
  console.log("\nruntime — reduced motion");
  const rm = await browser.newPage();
  await rm.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await rm.goto(APP_URL, { waitUntil: "load" });
  await rm.waitForSelector("#enterBtn");
  await rm.evaluate(() => {
    window.__m = 0;
    new MutationObserver(() => window.__m++)
      .observe(document.getElementById("motto"), { childList: true, characterData: true, subtree: true });
  });
  await B.sleep(8000);
  const rmCount = await rm.evaluate(() => window.__m);
  const rmText = await rm.evaluate(() => document.getElementById("motto").textContent.trim());
  ck(rmCount === 0, "under reduced motion the motto NEVER rotates", rmCount + " writes in 8s");
  ck(rmText === "Bauchi Peoples Redemption – Rescue & Rebuild",
     "…and the static markup it freezes on is the blueprint line", JSON.stringify(rmText));
  await rm.close();

  await browser.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
