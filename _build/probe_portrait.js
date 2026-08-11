// Throwaway probe, BUILD TIME ONLY — this one reaches the network on purpose,
// unlike every other harness here. It exists to answer one question before any
// pixel is embedded: does nass.gov.ng image id 652 actually belong to Senator
// Shehu Buba Umar?
//
// Why a browser at all: nass.gov.ng was rebuilt on the "newnass" theme and the
// roster is now client-rendered. /senators, /members/senators and /mp/senate all
// return the SAME 164,916-byte SPA shell containing neither "Buba" nor "652", so
// a plain fetch can never resolve the mapping. The control test already ran:
// 99999.jpg and abc.jpg both 404 while 652.jpg returns a real 61,921-byte JPEG,
// so the slot is real — but "real slot" is not "the right man's face".
//
//   node probe_portrait.js
//
// Asserts nothing and exits 0 either way. It reports what it saw; the decision to
// embed is a human one.

"use strict";
const puppeteer = require("puppeteer-core");
const fs = require("fs");

const CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  process.env.LOCALAPPDATA + "\\Google\\Chrome\\Application\\chrome.exe"
];
const EXE = CANDIDATES.find(p => p && fs.existsSync(p));
if (!EXE) throw new Error("no Chrome found");

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await puppeteer.launch({
    executablePath: EXE, headless: true,
    defaultViewport: { width: 1400, height: 1000 },
    args: ["--no-first-run", "--no-default-browser-check"]
  });
  const page = await browser.newPage();

  for (const url of ["https://nass.gov.ng/senators", "https://nass.gov.ng/mp/profile/652"]) {
    console.log("\n=== " + url);
    try {
      await page.goto(url, { waitUntil: "networkidle2", timeout: 45000 });
    } catch (e) { console.log("  nav: " + e.message); }
    await sleep(2500);

    // 1. Any element whose text mentions Buba, with its nearest image.
    const hits = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll("*").forEach(el => {
        if (el.children.length) return;                       // leaf nodes only
        const t = (el.textContent || "").trim();
        if (!/buba/i.test(t) || t.length > 120) return;
        let img = null, p = el;
        for (let i = 0; i < 6 && p; i++, p = p.parentElement) {
          const c = p.querySelector("img"); if (c) { img = c.getAttribute("src"); break; }
        }
        out.push({ text: t, img });
      });
      return out.slice(0, 20);
    });
    console.log("  text nodes matching /buba/i: " + hits.length);
    hits.forEach(h => console.log("    " + JSON.stringify(h.text) + "  <- " + h.img));

    // 2. Does 652.jpg appear anywhere in the rendered DOM, and what sits near it?
    const img652 = await page.evaluate(() => {
      const el = [...document.querySelectorAll("img")].find(i => /\/652\.(jpe?g|png|webp)/i.test(i.src));
      if (!el) return null;
      let p = el, txt = "";
      for (let i = 0; i < 5 && p; i++, p = p.parentElement) {
        txt = (p.textContent || "").replace(/\s+/g, " ").trim();
        if (txt.length > 12) break;
      }
      return { src: el.src, alt: el.alt, near: txt.slice(0, 200) };
    });
    console.log("  img 652 in DOM: " + JSON.stringify(img652));

    // 3. How many MP images rendered at all — tells us whether the roster loaded
    //    or whether we are looking at an empty shell and reading nothing into it.
    const stat = await page.evaluate(() => {
      const mps = [...document.querySelectorAll("img")].filter(i => /images\/mps\//i.test(i.src));
      return { total: document.querySelectorAll("img").length, mps: mps.length,
               sample: mps.slice(0, 3).map(i => i.src) };
    });
    console.log("  imgs: " + JSON.stringify(stat));
    console.log("  title: " + JSON.stringify(await page.title()));
  }

  await browser.close();
})().catch(e => { console.error(e); process.exit(0); });
