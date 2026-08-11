// Throwaway: drive the real app in a real Chrome.
//
// The other four harnesses answer questions you can ask of a string. This one
// answers the questions you cannot: does it paint, does it click, does hovering
// an LGA darken it, and — the check that appears under EVERY stage of the plan
// and had never once been mechanised — does the page make zero network requests.
//
// puppeteer-core, not puppeteer: it downloads no browser, it drives the Chrome
// already on this machine. Nothing here ships; the app gains no dependency.

"use strict";
const puppeteer = require("puppeteer-core");
const fs = require("fs");
const path = require("path");

// Chrome first, Edge as the fallback. Both were present when this was written;
// if neither is, say so loudly rather than launching some other browser.
const CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  process.env.LOCALAPPDATA + "\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
];
const EXE = CANDIDATES.find(p => p && fs.existsSync(p));
if (!EXE) throw new Error("no Chrome or Edge found; checked:\n  " + CANDIDATES.join("\n  "));

// file://, deliberately — not the python http.server. That is how the app is
// actually opened, and Stage 9 requires a genuine file:// pass. Note we do NOT
// pass --allow-file-access-from-files: the app makes no subresource requests,
// so the flag would only hide a violation of the zero-request rule.
const APP = "file:///" + path.resolve(__dirname, "..", "prp-command-center.html").replace(/\\/g, "/");
const SHOTS = path.join(__dirname, "shots");

async function open(opts = {}) {
  const browser = await puppeteer.launch({
    executablePath: EXE,
    headless: opts.headless !== false,
    defaultViewport: { width: opts.width || 1280, height: opts.height || 800 },
    args: ["--no-first-run", "--no-default-browser-check", "--disable-features=Translate,MediaRouter"]
  });
  const page = (await browser.pages())[0] || await browser.newPage();

  // Two listeners that turn a clicker into a verifier. Attached here so every
  // check inherits them and nobody can forget.
  const net = [], errs = [];
  page.on("request", r => {
    const u = r.url();
    if (u === APP || u === "about:blank" || u.startsWith("data:") || u.startsWith("blob:")) return;
    net.push(r.resourceType() + " " + u);
  });
  page.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  page.on("pageerror", e => errs.push(String(e && e.message || e)));

  await page.goto(APP, { waitUntil: "load" });
  await page.waitForSelector("#enterBtn");
  return { browser, page, net, errs };
}

// First paint is deferred to enter(); nothing renders until this runs.
async function login(page) {
  const t0 = Date.now();
  await page.click("#enterBtn");
  await page.waitForFunction(() => document.querySelectorAll(".lga-shape").length === 20,
                             { timeout: 15000 });
  return Date.now() - t0;
}

// THE load-bearing helper. Do not replace this with elementHandle.click().
//
// Real Bauchi LGAs are concave. That is the entire reason the app computes
// poleOf() and stores lga.pole instead of using the area centroid — which falls
// OUTSIDE its own polygon for 1 of the 20. Puppeteer clicks an element at its
// bounding-box centre, so on a concave ring that click can land in a NEIGHBOUR,
// and the harness would report a confident pass having tested the wrong LGA.
// Going through lga.pole reuses the app's own guarantee that the point is
// inside the ring; getScreenCTM maps SVG user units to client pixels.
function lgaPoint(page, i) {
  return page.evaluate(idx => {
    const p = lgas[idx].pole, pt = svg.createSVGPoint();
    pt.x = p[0]; pt.y = p[1];
    const c = pt.matrixTransform(svg.getScreenCTM());
    return { x: c.x, y: c.y, name: lgas[idx].name };
  }, i);
}

// Ward dots are small circles, so a bbox centre IS the centre here.
function wardPoints(page) {
  return page.evaluate(() => [...document.querySelectorAll(".ward-dot")].map(g => {
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, agent: +g.dataset.agent };
  }));
}

// Real pointer path, in steps, so the map's `moved` accumulator actually ticks.
async function drag(page, from, dx, dy) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let s = 1; s <= 8; s++) await page.mouse.move(from.x + dx * s / 8, from.y + dy * s / 8);
  await page.mouse.up();
}

async function shot(page, name) {
  fs.mkdirSync(SHOTS, { recursive: true });
  const f = path.join(SHOTS, name + ".png");
  await page.screenshot({ path: f });
  return f;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = { open, login, lgaPoint, wardPoints, drag, shot, sleep, APP, EXE, SHOTS };
