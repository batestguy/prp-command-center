// Throwaway: parse and run the app's whole <script> block outside a browser to
// catch anything the §2-only harness cannot see (the §3 loop rewrite, the .v2
// storage keys, dangling references to the deleted WARDNAMES pool).
const fs = require("fs");
const src = fs.readFileSync("../prp-command-center.html", "utf8");

const m = src.match(/<script>([\s\S]*)<\/script>/);
if (!m) { console.log("FAIL: no <script> block"); process.exit(1); }
let js = m[1];

let fail = 0;
const ck = (ok, msg) => { console.log((ok ? "  ok   " : "  FAIL ") + msg); if (!ok) fail++; };

// 1. does it parse at all?
try { new Function(js); ck(true, "script block parses as valid JS"); }
catch (e) { ck(false, "script block parses: " + e.message); process.exit(1); }

// 2. run the data-building part (everything up to §6, which needs a real DOM)
const i6 = js.indexOf("   6. MAP");
const cut = js.lastIndexOf("/* ====", i6);
ck(i6 > 0 && cut > 0, "found the §6 banner to cut at");
const head = js.slice(0, cut);

const localStore = {};
const sandbox = {
  localStorage: {
    getItem: k => (k in localStore ? localStore[k] : null),
    setItem: (k, v) => { localStore[k] = String(v); },
    removeItem: k => { delete localStore[k]; },
  },
  document: { getElementById: () => null, createElementNS: () => ({ style: {}, setAttribute(){}, }) },
};
const run = new Function("localStorage", "document",
  head + "\n;return {lgas, agents, TOTAL_WARDS, TOTAL_PU, LGA_DEF, persist, store};");
let mod;
try { mod = run(sandbox.localStorage, sandbox.document); ck(true, "§0-§5 execute without error"); }
catch (e) { ck(false, "§0-§5 execute: " + e.message); process.exit(1); }

ck(mod.agents.length === 212, `212 agents, one per ward (${mod.agents.length})`);
ck(mod.TOTAL_WARDS === 212, `TOTAL_WARDS === 212 (${mod.TOTAL_WARDS})`);
ck(mod.TOTAL_PU === 5421, `TOTAL_PU === 5421 (${mod.TOTAL_PU})`);
ck(mod.lgas.length === 20, `20 LGAs (${mod.lgas.length})`);
ck(mod.lgas.every(l => l.wards >= 10 && l.wards <= 12), "every LGA reports 10-12 wards");
ck(mod.lgas.every(l => l.agentIds.length === l.wards), "agentIds count matches ward count per LGA");

// every agent must carry a real ward name from its own LGA's real list
const byName = Object.fromEntries(mod.LGA_DEF.map(d => [d[0], d[1]]));
const strays = mod.agents.filter(a => !byName[a.lga].includes(a.ward));
ck(strays.length === 0, `every agent's ward belongs to its own LGA (${strays.length} stray)`);
ck(!/Ward \d/.test(mod.agents.map(a => a.ward).join("|")), 'no "Ward N" placeholder survived');

// no ward name reused across the state (they are genuinely distinct registration areas)
const all = mod.agents.map(a => a.lga + "|" + a.ward);
ck(new Set(all).size === 212, "all 212 lga+ward pairs are unique");

const toro = mod.agents.filter(a => a.lga === "Toro");
ck(toro.length === 11, `Toro has 11 agents (${toro.length})`);
ck(toro.some(a => a.ward === "Jama'a/Zaranda"), "Toro includes Jama'a/Zaranda");

// storage: v1 keys must be neither read nor written
mod.agents[5].calls.push({ agentId: 5, durationInSeconds: 5, timestamp: Date.now() });
mod.persist();
const keys = Object.keys(localStore);
ck(keys.includes("prp.calls.v2"), `persist writes prp.calls.v2 (${keys.join(", ")})`);
ck(!keys.includes("prp.calls") && !keys.includes("prp.paid"),
   "persist writes no v1 key (stale v1 data stays quarantined)");
ck(!/store\.get\("prp\.(calls|paid)"/.test(js), "no code path reads a v1 storage key");

console.log(fail ? `\n${fail} CHECK(S) FAILED` : "\nall checks passed");
process.exit(fail ? 1 : 0);
