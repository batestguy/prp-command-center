# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A single-file demo web app: `prp-command-center.html` — a "war room" dashboard for monitoring polling-unit
agents across Bauchi State's **20 LGAs / 212 wards** for the Shehu Buba 2027 PRP gubernatorial campaign.

`First instructions.txt` is the original project blueprint (v1.0 spec) it was built from. Read it before
changing behaviour — it documents the user's explicit rejections (see "Hard constraints" below).
**It is not current in every respect**; see "Approved deviations from the blueprint" below before
"correcting" the app back toward it.

`DATA-SOURCES.md` records where the real data came from, its licence, and which parts are simulated. Read it
before touching `LGA_DEF` or any figure the UI displays.

`Shehu-Buba-2027-Command-Center.pdf` is the two-page non-technical sales document written for the principal,
generated from `_build/pitch.html`. Read "The pitch document" below before editing either — it is the one
artefact here that leaves the building, and it asserts the app's hard constraints in prose.

`###PYTHON_R_ENVIRONMENTS_REPORT.txt` is a machine-wide operations manual for this workstation's Python/R
interpreters, unrelated to the app itself. See "Toolchain" below.

## Files referenced below that are not in this repo

Four documents named throughout this file are **client or workstation material and are deliberately not
published** (`.gitignore` excludes them; the README's "What is not in this repo" says so publicly):

| File | What it is | Why it is withheld |
|---|---|---|
| `First instructions.txt` | The v1.0 project blueprint | Client document. Its rulings survive here — see "Hard constraints" and "Approved deviations from the blueprint". |
| `Shehu-Buba-2027-Command-Center.pdf` | The two-page sales document for the principal | Written for one reader, not for distribution. |
| `_build/pitch.html` | Source of that PDF | Same. |
| `###PYTHON_R_ENVIRONMENTS_REPORT.txt` | Machine-wide Python/R inventory for this workstation | Unrelated to the app, and it maps a specific machine. |

**The sections discussing them are kept deliberately — do not delete them as dead references.** They
record decisions rather than merely pointing at files, and one of them is load-bearing: "Hard constraints"
depends on the pitch document having *externally asserted* four of those constraints to the campaign, and
that remains true whether or not the file is in the repo. If you hold these locally they still apply; if
you do not, read those sections as the record of what was decided and why.

## Work in progress (as of 2026-08-08)

The 9-stage overhaul is **complete (2026-08-08)**, and so is **Stage 10**, which closed the only two
things it left open. The plan lives at
`C:\Users\TOSHIBA\.claude\plans\my-goal-is-you-valiant-river.md` and carries a Status section with the
findings and measurements from each stage. Read it before starting work.

Shipped: real Bauchi geometry (§2), real 212-ward data (§3), all colours behind `:root` tokens, light
"Bauchi sand" palette, the PRP emblem (crest, map watermark, Nabordo home-ward marker), the
pointer-follower badge (§12), the content layer — `STR`/`bi()` bilingual labels, the `MOTTOS` rotation,
the `Mujaddadi` brand line and the dossier — the three Stage 8 panel blocks (derived scale KPI,
₦ outstanding, senatorial-zone strength), and the Stage 9 **CC BY attribution + honesty line**.

**Stage 10 (2026-08-08) closed both of the items that were blocked on a human.** The user supplied
`images.jpg` and instructed us to decide the Hausa, so the follower badge now carries **his photograph**
and the status triad carries **three chosen Hausa words**. Nothing is open. Both are recorded below with
their provenance intact — read "The portrait" and "The Hausa" before touching either, because in both
cases *whose words / whose face* is the load-bearing fact, not the code.

**The About section shipped on 2026-08-11**, after the overhaul and outside its stages: a floating
bottom-right button (`#aboutBtn`) opening a credits dialog (`#aboutScrim`) that names the two developers
and says in plain prose why the system matters. Two things about it are decisions rather than defaults —
the button is **app-only** (the login card stays byte-identical), and the two phone numbers in it are
**real**. Its harness is `_build/verify_about.js`. Read "`#aboutBtn` lives inside `#app`" and
`DATA-SOURCES.md` §8 before touching it.

**Senatorial zones are declared by name, and `ZONES` (§3) throws at load** on an unknown LGA name, a
duplicate, or a ward sum ≠ 212 — a typo would otherwise drop one LGA from its zone with no symptom but
tallies that quietly stop reaching 212. `LGA_DEF` is ordered roughly north→south, so the three zones
happen to be the contiguous index blocks 0–6 / 7–12 / 13–19; **that is a coincidence of the scrape order
and must not be used to build them.** Provenance for the lists, and the externally-attested 74-ward
checksum on Bauchi North, are in `DATA-SOURCES.md` §7.

**The stipend is one constant.** `STIPEND_FULL` (§3) is read at four sites — roster seeding, the restore
path, `markPaid`, and the ₦-outstanding accumulator in `renderRight()`. An outstanding total computed
against a different literal than the one that pays it is off by a multiple of the stipend and looks
entirely plausible, which is why `verify_stage8.js` asserts the literal `75000` appears **exactly once**.

**The follower badge carries the candidate's photograph** (Stage 10), painted from `--portrait` in
`:root`. Stage 6 had shipped an "SB" monogram because no public source could be tied to him; what
resolved it was the campaign supplying the file, exactly as it resolved the emblem. See "The portrait"
below for the provenance caveat that still applies.

**The runtime drill-down pass is done**, and is now a permanent gate rather than a one-off:
`_build/verify_drilldown.js` drives a real Chrome over `file://` and runs the whole three-level chain by
pointer, by keyboard and by sidebar row, plus the drag guard and a zero-network assertion. On its first
run it found that **map clicks had never worked at all** — see "The pointer-capture trap" below. Keep the
harness; four stages of static tracing missed what it caught in thirty seconds.

## Running it

No build, no dependencies, no test suite, no package manager. Open `prp-command-center.html` directly in a
browser:

```powershell
start .\prp-command-center.html
```

Everything (HTML, CSS, JS, boundary data, mock data, SVG map, the PRP emblem) lives in that one file.
There is no network I/O and no external asset — icons are inline SVG paths rather than an icon font, the
LGA boundaries are embedded as encoded polylines rather than fetched, and the party emblem is a base64
PNG in a `:root` token rather than an `<img src>`. Keep it that way; the app must work offline. This
directory is not a git repository, so `.bak` copies are the only undo.

There is no test suite in the app, but there are harnesses in `_build/`. Run them after any change — see
`_build/README.md`:

```powershell
cd D:\ShehuBubaApp\_build
node verify_stage1.js ; node verify_stage2.js ; node verify_stage3.js ; node verify_stage4.js ; node verify_stage5.js
node verify_drilldown.js ; node verify_stage6.js ; node verify_stage7.js ; node verify_stage8.js ; node verify_stage9.js   # real Chrome
node verify_about.js                                                                                       # real Chrome
```

The static five are fast and catch structure. **`verify_drilldown.js` is the one that catches what the
others structurally cannot**: it drives Chrome over `file://` through the real drill-down, and it is how
both of the bugs below were found. Run it whenever you touch the map, an event handler, or `z-index`.
`verify_stage6.js` is the same shape and guards the follower badge — most importantly that it still does
**not** intercept clicks, which is the one way §12 can break the whole app. It also owns the **portrait**
(Stage 10): that `--portrait` decodes to a complete square JPEG no larger than 144px, that `#pfc` layers
it over `--crest-grad` in one shorthand, and that the blob appears exactly once. It writes
`shots/s6-portrait-4x.png` and asserts nothing about it — whether the face is *recognisable at 46px* is a
judgement, so it leaves a crop to be looked at rather than pretending a pixel count settles it.
`verify_stage7.js` owns the **Hausa triad** and the `#mStatus` pill width at 1280 and 390.

**`verify_stage9.js` is the whole-product gate**, and the only harness that runs the app end to end:
login → red LGA by pole → red ward dot → a real 5-second call → CSV export → **reload** → the call is
still there. It also guards the two things that are contractual rather than aesthetic — the **CC BY
credit must render at 1280 *and* 390**, and the call record must stay `agentId,durationInSeconds,timestamp`
with **no free-text note field**. That last one asserts the *shape of the stored record*, not the absence
of a textarea, because a note field could be added without any UI.

**`verify_about.js` is a geometry harness**, because that is the only way the About button can fail. It
runs the dialog end to end at 1280 *and* 390 and asserts the 38px disc intersects neither `#mapCredit`
(the CC BY line — a licence obligation, not another rectangle), nor a **real** toast, nor the 45px tab
bar at 390. Statically it pins the z-index strictly between `#pfc`'s 80 and `#tip`'s 90, and it proves
"app only" is structural — 0 client rects before login and again after logout, with no JS involved.
Its load-bearing check is the **general** one, added after the named-rectangle version passed on a build
where the button ate `#payToggle`: sample the footprint, let the DOM name anything interactive under it,
at rest and scrolled, on every tab. It was verified by breaking the fix and watching it report
`payToggle 59%` — a check that has never failed has not been tested.

**A timing note that cost a false failure.** `#pfc` fades over `transition:opacity .22s`, and
`verify_stage6.js` used to read its opacity after a fixed 300 ms sleep — 80 ms of margin. Under load
(eight Chrome launches back to back) the transition starts late and the read lands mid-fade at ~0.86, so
a provably correct CSS rule reported FAIL intermittently. It now polls until settled. **If a harness
check is flaky, fix the wait, not the assertion** — and confirm against a `.bak` before blaming the
current change, which is what showed this one was pre-existing.

`verify_stage4.js` is the one to watch when touching colour: it measures WCAG contrast rather than
asserting values, so it catches the failures that look fine on screen. Note that `verify_stage3.js`
deliberately **skips** its value table now — that table snapshots the dark palette and is kept as the
record that Stage 3 was a no-op. Its structural checks still run.

Login accepts any credentials (`senator` / `demo` are pre-filled). Click **Enter Command Center** — nothing
renders until `enter()` runs, since first paint is deferred to login.

If something needs a real HTTP origin rather than `file://`:

```powershell
C:\Python314\python.exe -m http.server 8000
```

## Toolchain

`###PYTHON_R_ENVIRONMENTS_REPORT.txt` inventories every interpreter on this machine (8 Python envs + R 4.5.2)
with a task→environment routing table. It is a workstation-wide reference that happens to live in this folder;
**this app needs none of it.** Consult it only if the project grows past a static file. Relevant entries,
paths verified present as of 2026-07-30:

| Need | Environment |
|---|---|
| Serve the file / general scripting | `C:\Python314\python.exe` (System Py 3.14.4) |
| Flask / FastAPI backend | `D:\appdev-env\Scripts\python.exe` (Py 3.14.4) |
| DB + auth + pytest + WebSockets | `C:\Users\TOSHIBA\miniconda3\envs\appdev-conda\python.exe` (Py 3.13.14) |
| Android packaging | `appdev-env` (BeeWare briefcase/toga) or `appdev-conda` (Kivy + buildozer) |
| Node / npm, if JS tooling is ever added | `node` v24.15.0 on PATH — but see the single-file constraint |

Two conventions from that report matter if you do invoke it: call the **exact executable path** (no
activation step), and never copy packages between envs — they are version-pinned and isolated
(`pandas 3.0` only exists on the 3.13/3.14 envs). `D:\ds-ml-env`'s `pip.exe` shim is broken; use
`python -m pip` there.

Caveat: the report's tail is a series of unmerged "PASTE INTO SECTION …" blocks — §3.9 (`appdev-env`) and
§3.10 (`appdev-conda`) exist only as pending patches and are absent from the §1 path table and §2 routing
table above them. Read the whole file, not just the numbered sections.

## File layout

The `<script>` block (starting ~line 577) is divided by numbered banner comments. When navigating, search for
the banner rather than scrolling:

| § | Concern |
|---|---|
| 0 | `store` — localStorage wrapper that degrades to in-memory in sandboxed frames |
| 1 | Utilities: `mulberry32` seeded RNG, `esc`, `naira`, `ago`, `mmss`, and the `STR`/`bi()` bilingual table |
| 2 | Geography — embedded real boundaries, projection, interior sampling |
| 3 | Mock data generation (`lgas`, `agents`) and persistence restore |
| 4 | Status engine (`statusOf`, `lgaTally`, `lgaStatus`) |
| 5 | `state` — the single mutable UI state object |
| 6 | Map: SVG construction, pan/zoom/tween, ward dots, hit-testing |
| 7 | Left sidebar (LGA list, search, filter chips) |
| 8 | Right panel (KPIs, status rows, payment chart, watchlist, feed) |
| 9 | Agent modal + call timer |
| 10 | Simulation engine (`tick`, `refresh`) |
| 11 | Chrome: clock, CSV export, mobile tabs, keyboard shortcuts, login, `MOTTOS` rotation, About dialog |
| 12 | `#pfc` pointer-follower badge — self-contained IIFE, builds its own element or returns |

CSS above it uses the same banner style, driven by `:root` custom properties (§ TOKENS).

## Architecture

**Status is derived, never stored.** `statusOf(agent)` computes green/yellow/red from
`Date.now() - agent.lastReport` against 24h/48h thresholds on every read. There is no `status` field on the
agent object and there must not be one — adding one would break the automatic ageing that the whole demo
rests on. LGA colour comes from `lgaStatus(lgaTally(lga))`, a majority vote that breaks ties toward the more
urgent colour.

**Rendering is full-redraw, not diffed.** `refresh()` (§10) calls `paintMap()`, `drawWards()`,
`renderSidebar()`, and `renderRight()` unconditionally; the panels rebuild their DOM via `innerHTML` from
template strings. Two timers drive it: the 7s simulation `tick()` and a 60s `setInterval(refresh)` that exists
purely so wards age past thresholds while the tab sits idle. So to make new data appear on screen, mutate
`agents`/`state` and call `refresh()` — do not hand-patch DOM nodes. Any user-supplied or generated text
interpolated into those templates must go through `esc()`.

**The map is real geography.** `RINGS_LL` holds the 20 actual Bauchi LGA boundaries — GRID3 via
geoBoundaries, CC BY 4.0 — embedded as Google-polyline strings and expanded by `decodePoly()` at load.
Each is a single simple ring, which is why `lga.cell` stays one flat `[x,y]` array and everything in §6
(hit-testing, path building, `selRing`) is unchanged from the schematic era. `proj()` flattens lon/lat into
a 1000-unit-tall space with a `cos(midLat)` correction on longitude. `STATE_RING` is **derived** from the 20
LGA rings by edge parity rather than downloaded, so the silhouette matches the LGA edges by construction —
the real ADM1 ring disagreed by up to 675 m and drew a visible double line.

**Do not run RDP or any other simplification on the rings.** geoBoundaries is topologically simplified so
neighbours share exact border vertices; simplifying each polygon independently opens visible slivers.
`DATA-SOURCES.md` has the measurements.

Ward dots are **indicative positions, not surveyed ward centres** — no public ward geometry exists at any
level (ADM3 404s). `interiorGrid()` lays a seeded jittered grid over each polygon and keeps interior points
clear of the edge; `spread()` picks n of them by farthest-point sampling; results are cached in
`wardPosCache`, so layout is stable across redraws and every dot is provably inside its own LGA.
`poleOf()` returns the survivor furthest from any edge — the pole of inaccessibility — and that is the label
anchor, because on real concave LGAs the area centroid can fall *outside* the polygon. `lga.centroid` still
exists for compatibility but must not be used to place anything.

Pan/zoom manipulates the `view` rect and writes it to the SVG `viewBox` in `applyView()`; `tweenTo()` +
`step()` animate camera moves on `requestAnimationFrame`. `applyView()` also rescales stroke widths and
label sizes by `view.w / W` so chrome stays visually constant while zoomed.

**The pointer-capture trap.** `pointerdown` calls `svg.setPointerCapture(ev.pointerId)`, which retargets
**every subsequent pointer event for that pointer to the `<svg>` root**. So in `pointerup`, `ev.target` is
always `svg`, and `closest(".lga-shape")` — which walks *up* the tree — can only ever return `null`. That
is why the handler stashes `hit: ev.target` on `pointerdown`, where the target is still trustworthy, and
reads `drag.hit` on release. **Do not "simplify" that back to `ev.target`.** It shipped that way from
v1.0 and meant map clicks selected nothing for the app's entire life; nothing about the source reads as
wrong, which is why only a browser could find it (`verify_drilldown.js`, 2026-08-07).

**Two stacking rules in the map panel, both load-bearing and both invisible in a screenshot.** The PRP
watermark is `#mapPanel::before` at `z-index:0`; `#map` must therefore carry `position:relative;z-index:1`
or the pseudo-element paints *over* the map (an absolutely-positioned `::before` sits in the
positioned-descendant layer, above a static sibling). `z-index:-1` is not the alternative — it drops the
watermark behind `.panel`'s own background. And because `#map` now has a positive `z-index`,
`.map-overlay` needs an explicit `z-index:2`: at its old `z-index:auto` it paints *below* `#map`, and
since the SVG has no background `#mapTitle` still looks perfectly correct while `#backBtn`
silently stops taking clicks. `verify_stage5.js` asserts the whole order.

**The map key is a strip below the map, not an overlay on it, and that is a correctness fix rather than a
tidy-up (2026-08-11).** `#legend` floated at the map's bottom-left until then, and measurement is what
moved it: at 1281 it hid **Bogoro entirely (100%)**, half of Tafawa Balewa, and slices of Dass, Alkaleri
and Toro — every one of them in **Bauchi South, the candidate's own senatorial district**. On a board whose
claim is "all 212 wards at once", an LGA nobody can see is not a cosmetic defect. Three things follow, and
each is a trap on its own:

- **No floating position is safe, so do not "just move it".** Bauchi is tall and narrow (aspect 0.737) in a
  wide column, so the ~147px dead columns at 1280 collapse as the window narrows and flip to top/bottom
  bands at mobile. A corner that is clear at one width is over land at another. Shrinking the box does not
  work either — only ~180x60 cleared Bogoro at 1281, which is too small to hold the CC BY credit legibly.
  Out of the map is the only position that is correct at every width, zoom and window shape.
- **`#legend` is now the last flex child of `#mapPanel`**, which is why `#map` had to become
  `flex:1;min-height:0` instead of `height:100%` — it is no longer the only in-flow child. Keep `#map{` at
  the start of a line and keep its `position:relative;z-index:1`; `verify_stage5.js` matches all three.
- **`--map-strip-h` is a *reservation*, not the strip's height, and that distinction is the whole trap.**
  It has exactly two call sites, both meaning "how much of the panel bottom is not map": `#zoomHint`'s
  bottom offset and `#mapPanel::before`'s inset (so the watermark centres on the map, not on map+strip).
  `#zoomHint` is the non-obvious one — it is `position:absolute` against **`#mapPanel`, not the SVG**, so
  without the offset it lands *on* the strip. The token is 88px because that is **measured**: the strip's
  real height depends on how the credit wraps, 62px at 1280 and 84px at 1024/500/390, so the reservation
  clears the tallest case with a little air. A token tuned only to 1280 puts the hint on the strip at the
  other desktop target. **Do not apply it to `#legend` as a `min-height`** — that was tried, and it inflates
  the strip to the worst case at *every* width, costing 26px of map height at 1280 to buy nothing. The
  harness could not see it (the invariant still held); rendering it could.

`verify_stage9.js` owns the invariant now — no `.lga-shape` may intersect `#legend`, asserted at 1280,
1024, 500 and 390, reporting offenders by name and percentage. See `_build/README.md` for why 500 is in
that list and 390 alone was not enough.

**The follower badge (§12) must never become a hit target.** `#pfc` is a 46px disc that parks itself on the
cursor. `pointer-events:none` in CSS and `aria-hidden` in JS are not politeness — without the first it
swallows every click in the app, starting with the 7px ward dots; without the second a screen reader
announces a decorative disc. Three more rules that look optional and are not:

- **It is absent, not hidden, under `(prefers-reduced-motion:reduce)` and `(pointer:coarse)`.** The IIFE
  returns *before* `createElement`. Reduced-motion means "no", not "less", and a touch device has no cursor
  to follow, so a permanent rAF loop there is battery spent on an effect nobody can see.
- **The rAF loop parks when it catches up** and restarts on the next `pointermove`. `applyView()` already
  runs every frame of a camera tween and on every unthrottled `pointermove` during a drag; a loop that never
  sleeps contends with `step()` (§6) for exactly the frames the map most needs. `verify_stage6.js` measures
  this rather than assuming it — 0 rAF calls in 900 ms of stillness.
- **It listens on `document`, not `#map`.** The SVG takes pointer capture during a drag (see the trap
  above), so a map-scoped listener goes silent the moment you grab the map — which is when the badge is
  most visible. `z-index:80` sits it below `#tip`'s 90 so it can never cover the tooltip under the same
  cursor.

**`#aboutBtn` lives inside `#app`, and that is the entire implementation of "not on the login screen."**
The About button is `position:fixed` to the viewport corner, so its *markup* position looks arbitrary and
is not: `#app` is `display:none` until `.on`, and has no transform or filter ancestor, so a fixed child
still positions against the viewport while inheriting the app's visibility. Hidden before `enter()`,
hidden again on logout, out of the login card's tab order — **no JS, no extra rule, no `.on` handler to
forget.** Moving it to body level costs three of those four and breaks the user's explicit "app only"
answer with nothing on screen to show for it. `#aboutScrim`, by contrast, **must** be at body level: it is
a sibling of `#pfc`, which is what makes `#aboutScrim.on ~ #pfc{opacity:0}` work. That rule is kept
**separate from the `#scrim` one** rather than comma-joined, because `verify_stage6.js:42` matches
`#scrim.on ~ #pfc{opacity:0}` with an anchored regex and a selector list breaks it — a Stage 6 failure in
a file Stage 6 did not touch.

**The corner has a z-index budget, and 85 is a range rather than a value.** `#aboutBtn` sits above `#pfc`
(80) so the follower badge cannot park on top of it, and below `#tip` (90) so it can never cover a ward
tooltip under the same cursor — below `#scrim`/`#aboutScrim` (100) and `#login` (200) follow from that.
Rounding it to 100 breaks two of the four at once, and none of it is visible in a screenshot. `#toasts`
moved from `bottom:14px` to **62px** (and 104px below 960px) to clear the disc: a toast overlapping the
button is not a defect an idle app shows you, it is one that appears the moment a ward goes red.
`verify_about.js` measures both, at 1280 and 390, against a **real** toast — an empty `#toasts` has no box
to collide with. The same harness holds the button off `#mapCredit`, which is a licence obligation and not
merely another rectangle.

**`#rightPanel{padding-bottom:48px}` reserves the corner, and it is on the *panel*, not on `.panel-body`.**
That distinction is the fix, not a detail. `.panel-body` is a scroll container: padding there lands *after
the last row*, so it clears the button when scrolled to the end and does nothing at rest. Padding on the
panel shrinks the scroll **viewport** — `.panel-body` is `flex:1` inside it — so the band is outside the
scrollable area at every scroll position. Below 960px the same reservation goes on `#leftPanel` and
`#rightPanel` at 44px, because one panel fills the viewport there and the LGA list is interactive all the
way down. **`#mapPanel` is deliberately excluded**: the key strip already occupies that band, and shrinking
the SVG to dodge a 38px disc costs more than it buys. At mobile the strip spans the full panel width, so it
takes `padding-right:52px` instead — that is what keeps `#mapCredit`'s own rect out from under the button,
and `verify_about.js` asserts exactly that pair.

This was found by **rendering it and looking**, after the harness passed. The button was covering 59% of
`#payToggle` ("Show all") and `elementFromPoint` at that button's centre returned `aboutBtn` — clicking
"Show all" opened About. The harness had asked whether the button hit three *named* rectangles, which were
the three the plan's geometry survey happened to measure; it had never asked the general question. It now
samples the whole footprint and lets the DOM name whatever is underneath, at rest **and** scrolled, on
every tab. **If you move the button, that check is the one that matters** — not the three named ones.

**The About dialog is a second modal, deliberately not the first one.** It has its own scrim and its own
`aboutLastFocus`. Reusing `#scrim` would drag in `closeModal()`'s running-call confirm and its
`state.activeAgent = null` — an About dialog asking whether to discard a call it never started; sharing
`lastFocus` (§9) lets one dialog's close steal the other's focus target. `Escape` resolves About → agent
modal → `resetView()`, and the `r` shortcut's guard tests **both** scrims, or `r` behind an open dialog
resets a map the user cannot see it happen to. The two developer phone numbers in it are **real**, unlike
every other number in the file — see `DATA-SOURCES.md` §8.

**The Hausa is two groups, and the split between them must survive.** `STR` (§1) holds eight `ha:`
strings, but they do not have the same standing:

- **Five are the campaign's own words** — *Unguwa*, *Karamar Hukuma*, *An biya*, *Rabin biya*,
  *Ba a biya ba*.
- **Three were chosen by us** in Stage 10, on the user's explicit instruction to decide — *Yana kai
  rahoto* (Reporting, "is delivering reports"), *Ya yi shiru* (At risk, "has gone quiet"),
  *Mawuyacin hali* (Critical). The register is plain-field on purpose: *ya yi shiru* is what the yellow
  state actually means to a ward organiser, which is more useful than a literal rendering of "at risk".

The `/* — chosen, not supplied — */` rule inside `STR` is not decoration; `verify_stage7.js` asserts it,
because merging the eight into one list is how a reviewer loses the ability to tell which three to check.
`DATA-SOURCES.md` §6 carries the same split. **The guard was inverted, not deleted** — Stage 7's harness
used to fail if the triad grew a `ha:`, and now fails unless it carries those three strings byte-exactly,
so a drive-by "improvement" to the Hausa is still a deliberate two-file edit.

Hausa reaches **four sites**: the payment key, `#mLoc`, the stipend pill, and `#mStatus`. Everything else
stays English — not from caution now, but because nobody supplied the vocabulary for section titles and
KPI captions and that reasoning did not change. The **ward tooltip** deliberately renders
`STR[STATUS_KEY[s]].en` rather than `bi()`: it is 230px wide and the row already carries the stipend, so
the Hausa would wrap it. It still reads the word out of `STR` instead of keeping its own copy.

Note `bi()` returns **markup**, so its call sites must be `innerHTML` and must `esc()` anything
agent-derived; `#mLoc` became an `innerHTML` site in Stage 7 and `#mStatus` in Stage 10 for exactly that
reason. `#mStatus` is safe without `esc()` — and only because its argument is `STATUS_KEY[s]`, a fixed key
off a derived status, so nothing agent-derived reaches the string.

**`STATUS_KEY` exists to delete a duplication, not to add an indirection.** `#mStatus` is written from
**both** `openAgent()` and `refresh()`, and each used to carry its own copy of the same green/yellow/red
ternary. Converting one and missing the other is not a visible bug: the label renders correctly on open
and silently reverts on the next 7 s `tick()`. Keep the single map.

**The motto interval must be stopped *and* restarted.** `startMottos()`/`stopMottos()` (§11) drive the
login-card slogan rotation. `enter()` calls `stopMottos()` — otherwise it writes to a hidden node every
6 s forever — and the **logout handler calls `startMottos()`**, without which the card is frozen for the
rest of the session after one logout. Under `prefers-reduced-motion:reduce` the interval **never starts**:
the global reduce block collapses every transition to `.01ms`, so a rotation left running there becomes a
hard text-flicker, i.e. worse than the animation it was meant to soften. `verify_stage7.js` measures all
three with a `MutationObserver` on `.motto` rather than reading `clearInterval` out of the source.
`MOTTOS[0]` is the blueprint line and uses an **en-dash (U+2013)**; the file shipped with an em-dash, and
the harness asserts the codepoint because the two are indistinguishable by eye.

**`.brand > span` is a child combinator, not a descendant selector.** The header tagline now contains a
nested `<span lang="ha">Mujaddadi</span>`. With `.brand span` both the 10.5px uppercase treatment *and*
the 960px `display:none` would apply to the inner span too — and nothing would look wrong, because the
parent is already hidden at that width. Keep the `>`.

**The portrait ships, and it was resolved by the principal, not by research.** Stage 6 refused to embed a
face: the plan named `nass.gov.ng/themes/newnass/images/mps/652.jpg`, that file is real (invalid ids 404;
652 returns a 61,921-byte JPEG), but **nothing tied id 652 to Senator Buba** — NASS is client-rendered and
`/senators`, `/members/senators`, `/mp/senate` and `/mp/profile/652` all paint the same SPA shell
containing neither "Buba" nor "652" (`_build/probe_portrait.js` keeps that evidence; it is still worth
reading, because it is the record of *why* a plausible-looking URL was not enough). What discharged the
blocker in Stage 10 is the user placing `images.jpg` in the folder and saying it is him — the same
mechanism that resolved the emblem via `PRP.jpg`.

**Be precise about what that is and is not.** `images.jpg` is a browser's default save name for a web
image, so this is *the principal says it is him*, not a sourced primary, and **no redistribution licence
is established**. That is a note for anyone circulating this build externally, not a blocker on the demo.
`DATA-SOURCES.md` §5 carries it.

Mechanics, all small and all easy to break by "tidying":

- `--portrait` in `:root` is a **JPEG**, not a PNG, and carries **no circular mask**. `#pfc` has
  `border-radius:50%`, and a border radius clips the background painting area — the browser cuts the
  square to the disc for free. The emblem is a masked PNG because it is composited onto sand at 7% and
  genuinely needs alpha; this one never is.
- `#pfc` paints it as **one `background` shorthand** with two layers,
  `var(--portrait) center/cover no-repeat, var(--crest-grad)`. It has to be one declaration: the shorthand
  resets `background-image`, so a separate line would clobber the gradient or be clobbered by it. The
  gradient stays underneath as the fallback and as what fills the clipped corners.
- **Keep `color:var(--on-red)` on `#pfc`** even though the initials are gone. It is Stage 4's fix for
  inherited `--txt`, and deleting it re-arms that trap the moment any text returns to the element.
- The encode is capped at **144px**: the disc is 46 CSS px, so at DPR 3 that is 138 device px and anything
  larger is bytes nobody can see. `_build/gen_portrait.py` sweeps 112/128/144 × q72–86 and chooses on
  measured size; `verify_stage6.js` reads the JPEG's own SOF marker and fails above 144.

**Determinism.** The *simulated* fields — agent names, phone numbers, payment status, seed `lastReport`
timestamps — come from `mulberry32(20270311)`, so every reload produces the same board. Ward names are no
longer among them: they are real, and come from `LGA_DEF` in fixed order. The live simulation deliberately
uses unseeded `Math.random()` instead. If you change generation order in §3, the entire demo dataset shifts.

**Persistence is narrow, and the key suffix is load-bearing.** Only call logs (`prp.calls.v2`) and manual
stipend marks (`prp.paid.v2`) survive reload, written by `persist()`. The agent roster and every
`lastReport` are regenerated fresh each load.

Both keys index by `a.id`, which is just the agent's position in the `agents` array. The v1 roster had 323
invented wards and this one has 212 real ones, so the two address the same slots with different meanings —
reading a v1 blob would silently attach every stored call to the wrong agent in the wrong LGA. **Bump the
suffix again if the roster size or §3 generation order ever changes.** Stale keys are simply abandoned;
that is the intended outcome, not a leak to clean up.

**Call logging.** `startCall` starts an interval-driven MM:SS display; on coarse-pointer devices it also
navigates to `tel:`. `endCall` pushes `{ agentId, durationInSeconds, timestamp }` and persists. Closing the
modal mid-call confirms before discarding. The header export button flattens all call logs to CSV.

## Hard constraints (from the spec's "DO NOTs")

- No free-text note capture anywhere in the call flow — duration metadata only.
- No manual override of map colours; status is 100% clock-derived.
- No backend or database; all data mock/simulated in the frontend.
- No 7:00 AM SMS briefing feature.
- Stay a single self-contained file with embedded CSS/JS and no external requests.
- Keep the `.demo-note` honesty line on the login screen verbatim.

And one the blueprint could not have known about:

- **The LGA boundaries are CC BY 4.0.** Attribution — "LGA boundaries: GRID3 Nigeria via geoBoundaries
  (CC BY 4.0)" — is a licence obligation, not decoration. It **ships now** as `#mapCredit`, inside the
  legend box, with the honesty line *"Real LGA boundaries · real ward names · indicative ward positions."*
  **Do not remove it, do not move it into the collapsed dossier, and do not let it become `display:none`
  at any width.** All three are how a credit stops being attribution while still appearing in the source,
  and `verify_stage9.js` fails on each. It sits inside `#legend` — but **the reason changed on 2026-08-11
  and the old one is now wrong**, so read "The map key is a strip" below before moving it. In short: the
  credit used to need the legend's `--overlay` box because the legend floated on the map and a credit
  painted onto a red LGA fill is unreadable. The legend is no longer on the map, so the credit now sits on
  panel background and is *more* legible, not less. What keeps it inside the legend today is that the
  licence notice should travel with the key rather than acquire a corner of its own that some future
  layout change can quietly hide — which is exactly what happened to the bottom-right corner, i.e.
  `#zoomHint`, which *is* hidden below 960px.

## Approved deviations from the blueprint

`First instructions.txt` is v1.0 and predates the real data. These changes are deliberate and
user-approved — **do not "fix" them back:**

| Blueprint says | Reality | Why |
|---|---|---|
| §5.1 "~323 wards, 5–15 per LGA" | **212 wards, 10–12 per LGA** | Bauchi has 212 real INEC registration areas. The blueprint figure is also arithmetically impossible: 20 × 15 = 300. |
| §8 dark mode | **Light "Bauchi sand" palette** (done, Stage 4) | User request. |
| Text-only "PRP" crest | **The real PRP emblem** — crest + map watermark, from campaign-supplied `PRP.jpg` | User request. Not redrawn: the artwork was supplied, so nothing about the mark is invented. |
| "Damban" | **Dambam** | The blueprint reproduces a common typo; the real boundary data forced the correction. |
| Generic ward names | Real ward names, Hausa bilingual labels | User request: "real ward names… not generic". |

The 5,285 vs **5,421** polling-unit question is a judgment call, not a deviation — see `DATA-SOURCES.md` §3.
The app displays 5,421 because that is what the per-LGA counts sum to. Do not hardcode 5,285.

## The pitch document

`Shehu-Buba-2027-Command-Center.pdf` (repo root, 2026-08-08) is a two-page non-technical sell aimed at the
principal, not at a developer. Its source is `_build/pitch.html` and both files are kept: **regenerate the
PDF, never edit it.**

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --no-pdf-header-footer `
  --print-to-pdf="D:\ShehuBubaApp\Shehu-Buba-2027-Command-Center.pdf" "file:///D:/ShehuBubaApp/_build/pitch.html"
```

Three things about it are instructions, not taste:

- **It is plain prose by explicit request** — no bullet points, no bold, no headings past the title, no
  technical vocabulary. Two A4 pages is a ceiling, so confirm the page count after any edit; one added
  paragraph spills to a third. `--no-pdf-header-footer` is what keeps Chrome's URL-and-date furniture off
  the page, and `@page{size:A4}` in the file sets the rest.
- **It states the app's hard constraints to a client, which makes them externally asserted.** The document
  tells the reader that ward colour cannot be set by hand, that a call records duration and nothing else,
  that the app reaches no network and keeps no data with a third party, and that the boundaries and ward
  names are real while the agents are simulated. Those are four of the "Hard constraints" above. Relaxing
  one turns this file into a false statement to the campaign — so either fix it in the same change, or
  don't relax it.
- **The honesty paragraph is the login `.demo-note` restated at length.** Keep the two in agreement. A
  pitch franker than the product invites a question nobody has prepared for; a pitch less frank than the
  product is the thing the `.demo-note` exists to prevent.

**The stipend figure is deliberately absent from the prose.** ₦75,000 is `STIPEND_FULL` (§3) and is demo
data; a specific naira amount in a document going to a campaign reads as a budgeted commitment rather than
a placeholder. It was drafted with the number and cut before rendering. Restore it only if the user
confirms the figure is settled.

Claims in the document that are load-bearing on data, if any of it changes: 20 LGAs, 212 wards, "more than
five thousand polling units" (deliberately vague — it sidesteps the 5,285 vs 5,421 question above), Hausa
alongside English, the emblem, and the Nabordo home-ward marker.

## Conventions to match

- Vanilla ES6, `"use strict"`, no framework, no bundler. Terse single-line helpers are idiomatic here.
- Two-space indent; the numbered banner comments are load-bearing navigation — extend the scheme, don't drop it.
- **Every colour lives in `:root`.** No hex or `rgba()` literal may appear anywhere else in the stylesheet;
  `verify_stage3.js` fails the build if one does. Add a semantic token instead.
- The status triad is stored as **RGB triplets** — `--green-rgb:46,204,113` feeds `--green:rgb(var(--green-rgb))`
  and `--green-soft:rgba(var(--green-rgb),.14)` — so every glow, keyframe and tint derives from three numbers.
  Retinting the status system means editing those three lines, not thirty sites.
- `--green-ink` / `--yellow-ink` / `--red-ink` are the **text** variants and on the sand palette they are
  genuinely different values from the fills. Use the ink for type and the plain token for fills: a colour
  that carries a 9px dot can still fail contrast as 10px type. `verify_stage4.js` enforces this.
- Inks are named for what they sit **on**, because that is what decides the value: `--on-red`, `--on-green`,
  `--on-yellow`, `--chip-ink`. There is deliberately **no single `--on-status`** — white fails on amber
  (3.25:1) and dark ink fails on red (2.71:1), so `.avatar` takes a per-status class instead.
- **Declare `color` on anything with a coloured background.** Inherited `--txt` is the trap a token sweep
  cannot see; `.crest` had it and read as dark ink on a red disc the moment the theme flipped.
- JS mirrors the triad three times, in §4: `COLOR` is what gets **painted** (SVG fills/strokes — it stays
  literal 6-digit hex because `paintMap()` concatenates a two-digit alpha onto it), `INK` is the **text**
  twin, and `TINT` holds each status's `[unselected, selected]` fill alpha. The alphas are **not uniform**:
  amber is the lightest of the three and nearest in hue to the sand background, so one alpha for all three
  leaves it indistinguishable from the paper. All three must be updated alongside the `:root` tokens.
- Layout targets 1024x768 desktop and 390x844 mobile; below 960px the side panels collapse into the `#tabs`
  tablist and `showTab()` governs visibility. **`main` has a third breakpoint at 1240px** where the
  sidebars widen from 280/320 to 340/380. The gate is load-bearing, not a flourish: above it the map
  letterboxes and the side columns are dead width, but below it the map turns *width*-constrained and the
  same widening comes straight off the map — ungated it cost 1024x768 **31% of its drawn map** to feed
  panels that were not the constraint there. Measure the drawn map, not the map element, before touching
  these numbers; the element is mostly letterbox at 1280.
- Accessibility is already wired: `aria-*` on controls, an `#live` polite region via `announce()`, focus
  restore on modal close. Preserve it in new UI.
- Keyboard shortcuts: `Esc` closes modal / resets view, `/` focuses search, `r` resets view.
