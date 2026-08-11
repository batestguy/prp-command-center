# PRP Command Center — Bauchi State

**Bauchi is won ward by ward. This holds all 212 of them on one screen, and shows which ones went quiet
today.**

[![Live demo](https://img.shields.io/badge/live%20demo-open-c8102e)](https://batestguy.github.io/prp-command-center/)
[![Single file](https://img.shields.io/badge/build-1%20HTML%20file-2e7d4f)](prp-command-center.html)
[![Dependencies](https://img.shields.io/badge/dependencies-0-2e7d4f)](#run-it)
[![Network requests](https://img.shields.io/badge/network%20requests-0-2e7d4f)](#the-engineering)
[![Coverage](https://img.shields.io/badge/20%20LGAs-212%20wards-b8860b)](DATA-SOURCES.md)
[![License](https://img.shields.io/badge/license-MIT-555)](LICENSE)

![The state board — 20 LGAs coloured by the clock](docs/img/hero-state.png)

### ▶ [Open the live demo](https://batestguy.github.io/prp-command-center/)

…or download one file and open it. That is the whole install.

---

## What it is

A campaign war-room dashboard for the Shehu Buba 2027 PRP gubernatorial campaign in Bauchi State. Every
polling-unit agent across **20 local governments and 212 wards** appears on one board, and each ward is
coloured by one thing only: how long it has been since that agent last reported.

Green means they reported inside 24 hours. Amber means they have gone quiet for a day. Red means two days
of silence. Nobody sets those colours by hand — they are computed from the clock every time the screen
redraws, so nobody can report good news that isn't there.

Payment sits beside silence, because an unpaid agent is usually the one who stops answering. Every call is
logged, so effort is seen rather than claimed. It runs from a single file with no internet and no server,
so the campaign's people and numbers stay in the campaign's hands.

## The screens

| | |
|---|---|
| [![Login](docs/img/login.png)](docs/img/login.png) | **Login.** The party crest, a rotating campaign motto, and the honesty line that ships with every build: *"Demonstration build. Any credentials are accepted and no data leaves this device."* |
| [![Drill-down](docs/img/lga-drilldown.png)](docs/img/lga-drilldown.png) | **One LGA, all its wards.** Click any local government and the camera flies to it, drawing a dot per real ward — here Dambam, 10 wards, 3 active, 3 at risk, 4 critical. Ward names are real. |
| [![Agent modal](docs/img/agent-modal.png)](docs/img/agent-modal.png) | **The agent, and a live call.** Labels are bilingual English/Hausa. The timer is running: a call records its **duration and nothing else** — there is no note field anywhere in the flow. |
| [![Right panel](docs/img/right-panel.png)](docs/img/right-panel.png) | **The executive summary.** Coverage, ward status, strength by senatorial district with the candidate's own marked *HOME*, payment health, and a call list ordered by who has been silent longest. |
| [![Mobile](docs/img/mobile.png)](docs/img/mobile.png) | **390 px.** Below 960 px the side panels collapse into a tab bar. Rendered with a touch pointer, so this is what a phone actually shows. |

## What is real, and what is simulated

This is the part most demos are vague about, so it is stated up front — and most of it is the selling
point rather than the caveat.

| | Status | Source |
|---|---|---|
| **LGA boundaries** | ✅ Real | GRID3 Nigeria via geoBoundaries, CC BY 4.0. All 20 Bauchi LGAs, 4,528 vertices, embedded as encoded polylines. |
| **Ward names** | ✅ Real | All 212 INEC registration areas, scraped and cross-checked, three source defects caught and corrected. |
| **Senatorial districts** | ✅ Real | Bauchi North / Central / South, declared by name and validated at load — 74 / 63 / 75 = 212. |
| **Polling-unit counts** | ✅ Real | 5,421, the sum of the per-LGA counts. |
| **Ward positions on the map** | ⚠️ **Indicative** | No public ward geometry exists at any level. Dots are placed by seeded sampling **inside the correct polygon**, so every dot is provably in its own LGA — but they are not surveyed ward centres, and the app says so on screen. |
| **Agents, phone numbers, report times, stipends** | ❌ Simulated | Seeded `mulberry32(20270311)`, so every reload produces the same board. Not real people, not real money. |

The running app carries this same distinction in two places that are not allowed to disappear: the login
honesty line, and the credit under the map — *"Real LGA boundaries · real ward names · **indicative** ward
positions."*

## How it works

**Status is derived, never stored.** `statusOf(agent)` computes green/amber/red from
`Date.now() - agent.lastReport` against 24 h and 48 h thresholds, on every read. There is no `status`
field on an agent and there must not be one — adding one would break the automatic ageing the whole thing
rests on. An LGA's colour is a majority vote of its wards, ties breaking toward the more urgent colour.

**Rendering is full redraw, not diffed.** A 7-second simulation tick and a 60-second interval both call
`refresh()`, which repaints the map and rebuilds both panels from template strings. To make new data
appear you mutate state and call `refresh()`; nothing hand-patches a DOM node.

**The map is real geography, not a schematic.** The 20 boundary rings are decoded at load and projected
into a 1000-unit space with a `cos(midLat)` correction on longitude. The state silhouette is **derived
from the 20 LGA rings by edge parity** rather than downloaded — the real ADM1 ring disagreed with the LGA
edges by up to 675 m and drew a visible double line. The rings are deliberately **not** simplified:
geoBoundaries is topologically simplified already, so neighbours share exact border vertices, and
simplifying each polygon independently opens visible slivers.

**Ward dots are placed, not guessed at random.** A seeded jittered grid is laid over each polygon, points
too close to an edge are discarded, and farthest-point sampling picks the *n* needed. Results are cached,
so layout is stable across redraws. The label anchor is the **pole of inaccessibility** — the interior
point furthest from any edge — because on real concave LGAs the area centroid can fall *outside* the
polygon it belongs to.

## The engineering

There is no test suite in the app. There are **eleven harnesses** in [`_build/`](_build/README.md), and
**six of them drive a real Chrome over `file://`**. That split is the interesting part, because every
defect worth reading about here was invisible to the other five.

**Map clicks had never worked. Not once, in the app's entire life.**
`pointerdown` calls `svg.setPointerCapture()`, which retargets every subsequent pointer event for that
pointer to the `<svg>` root. So by `pointerup`, `ev.target` is always `svg`, and
`closest(".lga-shape")` — which walks *up* the tree — can only ever return `null`. Nothing about the
source reads as wrong. Four stages of static tracing missed it; a browser found it in thirty seconds. The
fix stashes `ev.target` on `pointerdown`, where it is still trustworthy.

**The About button was eating another button's clicks, with all eleven harnesses green.**
The geometry harness asked whether the button overlapped three *named* rectangles — the three a survey had
happened to measure. It had never asked the general question. The button was covering **59 % of
`#payToggle`**, and `elementFromPoint` at that button's centre returned `aboutBtn`: clicking "Show all"
opened the About dialog. A screenshot found it in one look. The check now samples the button's whole
footprint and lets the DOM name whatever is underneath, at rest **and** scrolled to the end, on every tab
— and it was confirmed by breaking the fix and watching it report `payToggle 59%`. *A check that has never
failed has not been tested.*

**The map key was hiding an entire LGA in the candidate's own district.**
The legend floated at the map's bottom-left for four stages, and every check stayed green: the CC BY
credit inside it was present, rendered and not `display:none` — the whole list of ways a credit can stop
being attribution. Nobody had asked what the box was sitting *on top of*. At 1281 px it covered **Bogoro
entirely (100 %)**, half of Tafawa Balewa, and slices of Dass, Alkaleri and Toro — every one of them in
**Bauchi South, the candidate's own senatorial district**. On a board whose claim is "all 212 wards at
once", an LGA nobody can see is not a cosmetic defect. No floating position was safe, because Bauchi is
tall and narrow in a wide column and the dead columns collapse as the window narrows; the key is now a
strip *below* the map, which is correct at every width. The invariant — no LGA path may intersect the key
— is asserted at 1280, 1024, 500 and 390 px, and reports offenders by name and percentage.

The lesson all three share: **the harness tested the property somebody thought to list, not the one that
mattered.** Prefer "nothing interactive is under this element" to a list of things that must not be.

## Constraints by design

These are not limitations working around a deadline. They were specified, and they are enforced.

- **No free-text notes anywhere in the call flow.** A call stores `agentId`, `durationInSeconds`,
  `timestamp`. The harness asserts the *shape of the stored record*, not the absence of a textarea,
  because a note field could be added with no UI.
- **No manual override of map colours.** Status is 100 % clock-derived. There is no code path that sets a
  colour by hand.
- **No backend and no database.** Nothing to breach, nothing to subpoena, no third party holding a list of
  the campaign's ward organisers.
- **No external request of any kind.** Not a font, not an icon, not the map. Icons are inline SVG paths,
  boundaries are embedded polylines, the party emblem is a base64 PNG in a CSS token. The harnesses fail
  the build on a single non-`data:` request.
- **The honesty line stays verbatim.** A demo that oversells itself invites a question nobody has
  prepared for.

## Run it

No build, no dependencies, no package manager. Download `prp-command-center.html` and open it.

```powershell
start .\prp-command-center.html
```

Login accepts any credentials — `senator` / `demo` are pre-filled. Nothing renders until you click
**Enter Command Center**; first paint is deferred to login.

Keyboard: `Esc` closes a modal or resets the view, `/` focuses search, `r` resets the view.

## Verify it

```powershell
cd _build
npm install                                        # puppeteer-core only, for the browser harnesses
node verify_stage1.js ; node verify_stage2.js ; node verify_stage3.js ; node verify_stage4.js ; node verify_stage5.js
node verify_drilldown.js ; node verify_stage6.js ; node verify_stage7.js ; node verify_stage8.js ; node verify_stage9.js
node verify_about.js
node render_readme.js                              # regenerates docs/img/
```

`puppeteer-core` downloads no browser — it drives the Chrome already installed. **The app itself gains no
dependency;** `_build/` ships nothing into it. `verify_stage9.js` is the whole-product gate: login → a red
LGA by its pole → a red ward dot → a real five-second call → CSV export → reload → the call is still
there. `verify_stage4.js` measures WCAG contrast rather than asserting values, which is how it catches the
failures that look fine on screen.

Full notes on what each harness proves, and why, are in [`_build/README.md`](_build/README.md).

## What is not in this repo

Four documents are deliberately withheld. They are named because a reader of `CLAUDE.md` will see them
referenced there, and a dead reference reads as rot:

| File | Why |
|---|---|
| `First instructions.txt` | The v1.0 client blueprint. Its rulings survive in `CLAUDE.md` under "Hard constraints" and "Approved deviations from the blueprint". |
| `Shehu-Buba-2027-Command-Center.pdf` | A two-page sales document written for the principal. Written for one reader, not for distribution. |
| `_build/pitch.html` | The source of that PDF. |
| `###PYTHON_R_ENVIRONMENTS_REPORT.txt` | A machine-wide Python/R inventory for the workstation this was built on. Unrelated to the app, and it maps a specific machine. |

The sections of `CLAUDE.md` that discuss them are kept on purpose: they record decisions, not just file
locations.

## Licence and attribution

The **code** is [MIT](LICENSE). Several things travelling with it are not — read
**[`NOTICE.md`](NOTICE.md)** before reusing anything, and [`DATA-SOURCES.md`](DATA-SOURCES.md) for full
provenance and method.

> **LGA boundaries: GRID3 Nigeria via geoBoundaries (CC BY 4.0).**

That credit is a licence obligation, not decoration. It ships inside the running app, visible at every
width, and a harness fails the build if it is removed, hidden, or buried in a collapsed drawer.

Two further carve-outs, stated plainly so nobody downstream mistakes them for cleared artwork:

- **The PRP emblem** (`PRP.jpg`, and the crest and watermark derived from it) is the party's registered
  mark, supplied by the campaign. **All rights reserved** — it is published as delivered, and no
  redistribution permission is granted here.
- **The candidate's portrait** (`images.jpg`, and the follower badge derived from it) rests on **the
  principal's own account** that the photograph is him. There is **no primary source and no established
  redistribution licence.** It is published as delivered; do not reuse it. Obtaining a rights-cleared
  original remains an open follow-up, and this repository being public does not close it.

Ward names are public INEC registration areas. Every agent, phone number and naira figure in the app is
simulated.

## Credits

Developed and implemented by

- **Ibrahim Ahmad Aliyu** — Statistician, Data Scientist
- **Jerry Bannister Zachary** — Statistician, Data Scientist

Built for the Shehu Buba 2027 PRP gubernatorial campaign, Bauchi State.
