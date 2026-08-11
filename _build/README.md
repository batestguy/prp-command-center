# `_build/` — throwaway generators and verifiers

**Nothing in this folder ships.** The app is `../prp-command-center.html`, one self-contained file. These
scripts fetch reference data, reshape it into JS literals, splice it into the HTML, and then check the
result. They are run by hand, not by any build system — there is no build system.

**Three things named below are not in the published repo.** `pitch.html` and its PDF are client collateral
(see "Collateral" at the end, and `../CLAUDE.md` → "Files referenced below that are not in this repo");
`index.html.txt` is a raw third-party page scrape, whose derived and checked evidence ships as `wards.json`
and `wards-report.txt`; and `shots/` is harness output that any run regenerates. The sections describing
them are kept because they record how the data was obtained and checked. The curated screenshots that do
ship are `../docs/img/`, written by `render_readme.js`.

Python: `C:\Python314\python.exe` (has `requests`, `beautifulsoup4`, `lxml`).
JS harnesses: `node` on PATH. Run them **from this directory** — they open `../prp-command-center.html`
by relative path.

```powershell
cd D:\ShehuBubaApp\_build
node verify_stage1.js ; node verify_stage2.js ; node verify_stage3.js ; node verify_stage4.js ; node verify_stage5.js
node verify_drilldown.js ; node verify_stage6.js ; node verify_stage7.js ; node verify_stage8.js ; node verify_stage9.js   # real Chrome
node verify_about.js                                                                                       # real Chrome
```

## Verifiers — run these after any change

| File | Proves |
|---|---|
| `verify_stage1.js` | §2 geometry: 20 cells, 4,528 vertices, every label anchor inside its polygon, no ward dot outside its LGA, none stacked, placement deterministic, interior grids built under 350 ms |
| `verify_stage2.js` | Executes §0–§5 of the real file headless against a stubbed DOM/localStorage: 212 agents, every ward belongs to its own LGA, all 212 pairs unique, `.v2` keys written and no v1 key read |
| `verify_stage3.js` | Structural guard on the token architecture: no dangling `var()`, **no colour literal outside `:root`**, `COLOR`/`INK` agree with their tokens. Also holds the 61-entry proof that Stage 3 was a no-op — now dormant, see below |
| `verify_stage4.js` | **WCAG AA contrast for the light palette.** Implements sRGB relative luminance and composites alpha chips onto the surface they actually sit on, then checks every text/surface pair, both stops of each button gradient, the per-status avatar inks, and that the three LGA map fills stay distinguishable from each other and from the paper |
| `verify_stage6.js` | **Mostly a browser harness** — see the Browser harness section. Static half checks the §12 banner and that both media guards `return` *before* `createElement`; the runtime half is where the stage is actually proved |
| `verify_stage5.js` | The PRP emblem and its two uses: the data URI decodes to a real square PNG **with transparency** (palette PNGs need a `tRNS` chunk — the circular mask is the whole point), the blob appears **exactly once**, the watermark/`#map`/`.map-overlay` stacking order is right, and the Nabordo marker lives in `gShapes`, resolves by name, and scales off `--k` |

## Browser harness

`browser.js` drives the Chrome already installed on this machine via **`puppeteer-core`** — it downloads no
browser, and `node_modules/` is acceptable here only because **`_build/` ships nothing**; the app gains no
dependency. It loads the app over **`file://`**, deliberately, because that is how the app actually runs.
`--allow-file-access-from-files` is **not** passed: the app makes no subresource requests, so the flag would
only mask a violation of the zero-request rule. Two listeners are attached in `open()` so no check can forget
them — any non-`data:` request fails the run, and so does any console error.

| File | Does |
|---|---|
| `verify_drilldown.js` | The full three-level drill-down, by pointer, by keyboard and by sidebar row, plus the drag guard and the zero-request/zero-error assertions. `node verify_drilldown.js <path.html>` A/Bs any other build |
| `verify_stage4_browser.js` | Stage 4's by-eye list measured on **rendered** colour rather than tokens |
| `render_stage5.js` | Screenshots only. Asserts nothing, always exits 0 — the "let me see it" companion to `verify_stage5.js` |
| `render_mapkey.js` | Screenshots only, the same shape: the companion to `verify_stage9.js`'s map-key checks. Two frames at each of **1280 / 1024 / 500 / 390** — the whole window, and a crop of the strip with the bottom of the map above it. Look at the crops: Bogoro, Dass and Tafawa Balewa are the LGAs the old floating legend covered, and the strip should read as part of the panel rather than a footer bolted on. It prints each strip's **measured height** beside its map size, which is how the `min-height` mistake below was caught |
| `verify_stage6.js` | The photo-follower cursor. Proves the badge does **not** eat clicks (it selects an LGA and opens a 7px ward dot with the badge parked on top), that the rAF loop **parks** when idle, and that `#pfc` is *absent from the DOM* — not merely invisible — under both reduced-motion and a coarse pointer. Since Stage 10 it also owns the **portrait**: that `--portrait` decodes to a complete square JPEG (SOI…EOI) no larger than **144px** — read off the file's own SOF marker, because 46 CSS px at DPR 3 is 138 device px and anything larger is bytes nobody can see — that the blob appears exactly once, and that `#pfc` layers it over `--crest-grad` in **one** `background` shorthand (the shorthand resets `background-image`, so two declarations would fight). It writes `shots/s6-portrait-4x.png` and **asserts nothing about it**: whether the face reads at 46px is a judgement, so it leaves a crop to be looked at |
| `verify_stage7.js` | The content layer. **Measures the motto interval** with a `MutationObserver` on `.motto` rather than reading `clearInterval` out of the source: it must rotate before login, write **0 times in 8 s after login**, restart on logout, and never start at all under reduced motion. Also asserts `MOTTOS[0]`'s **en-dash codepoint**, and that the emblem blob was not duplicated by the dossier. Its `STR` check was **inverted, not deleted**, in Stage 10: it used to fail if the status triad grew a `ha:`, and now fails unless the triad carries the three **chosen** words byte-exactly and still marks them `— chosen, not supplied —`. `SUPPLIED` and `CHOSEN` are separate tables here for the same reason (see `../DATA-SOURCES.md` §6). It also proves `#mStatus` is bilingual **and stays bilingual after a `refresh()`** — the pill is written from two places, so a one-sided conversion would show on open and revert on the next tick — and that the longest of the three (`Critical Mawuyacin hali`) does not overflow its pill at 1280 **or** 390. Sleeps ~30 s — the price of proving a 6 s interval really stopped |
| `verify_stage8.js` | The three new right-panel blocks. The load-bearing check is the **74 / 63 / 75 = 212** zone ward split — 74 is externally attested for Bauchi North (`../DATA-SOURCES.md` §7), so a misspelt LGA name shows up as a wrong tally rather than as nothing. Also proves the scale KPI **derives** from `TOTAL_PU` (neither 5,285 nor 5,421 may appear as a code literal — it strips comments first, because the file legitimately names both numbers in prose to explain why), that `75000` survives in exactly one place, that ₦ outstanding drops by exactly one stipend on "Mark stipend paid", and that nothing **overflows or wraps at 390 px** — which is how the "Home district" badge got shortened to "Home" |
| `verify_stage9.js` | **The whole-product gate**, and the only harness that runs the app end to end: login → red LGA by pole → red ward dot → a real 5 s call → CSV export → **reload** → the call is still there, plus the keyboard pass and zero-network over `file://`. Its other half is contractual rather than aesthetic: the **CC BY credit must render at 1280 *and* 390** (it asserts `#zoomHint` *is* hidden at 390 first, as a control proving that width really does hide things), must not be inside the collapsed `<details>`, and the stored call record must stay `agentId,durationInSeconds,timestamp` — asserting the **shape of the record**, not the absence of a textarea, since a note field could be added with no UI. Since 2026-08-11 it also owns the map key's real invariant: **no `.lga-shape` may intersect `#legend`**, at **1280, 1024, 500 and 390**, reporting offenders by name and percentage so a regression reads `Bogoro 100%` rather than `false`. It measures against each path's bounding rect, which over-states a concave LGA on purpose — fail loud on a near miss rather than pass on a real one. Two companions keep the geometry honest: `#zoomHint` must clear the strip (it is absolute against `#mapPanel`, not the SVG, so it needs `--map-strip-h` in its offset), and `#legend` must sit inside `#mapPanel` **below** `#map`'s rect, i.e. be a strip rather than an overlay |
| `verify_about.js` | The About button and its dialog. Almost entirely a **geometry and focus** harness, because that is where this feature can only fail invisibly: it runs the whole thing at **1280 and 390** and asserts the 38px disc does not intersect `#mapCredit` (a licence obligation — see the CC BY note in `../CLAUDE.md`), does not intersect a **real** toast (it calls `toast()` to make one; an empty `#toasts` has no box to collide with), and at 390 clears the 45px tab bar. Statically it pins `#aboutBtn`'s **z-index strictly between `#pfc`'s 80 and `#tip`'s 90** — 85 is a range, not a value — and that `#aboutScrim.on ~ #pfc` is its **own rule**, since comma-joining it onto the `#scrim` one breaks `verify_stage6.js:42`'s anchored regex and the failure would read as a Stage 6 regression. Also proves the "app only" answer is structural: the button renders **0 client rects** before login and again after logout, with no JS involved, because it is markup inside `#app`. Each phone number must appear **exactly twice** — once as the `tel:` href and once as that same anchor's label — so a number cannot dial somewhere other than what it reads. **Its load-bearing check is the general one**: sample the button's whole footprint with `elementsFromPoint` and let the DOM name anything interactive under it, **at rest and scrolled to the end**, on every tab. That check exists because the named-rectangle version passed while the button covered 59% of `#payToggle` — see the note below |
| `probe_portrait.js` | **Reaches the network on purpose**, unlike everything else here. A one-off that tried and failed to tie nass.gov.ng image id 652 to Senator Buba; kept as the evidence behind the placeholder monogram. Asserts nothing |

Two rules that a future agent would otherwise get subtly wrong:

- **Click the pole, never the bounding-box centre.** Real Bauchi LGAs are concave — that is the entire
  reason the app computes `poleOf()` — and the area centroid falls *outside* its own polygon for 1 of the 20.
  `elementHandle.click()` targets the bbox centre, so it can land in a neighbour and report a confident pass
  having tested the wrong LGA. Use `lgaPoint()`, which reads `lgas[i].pole` and maps it through
  `getScreenCTM()`.
- **Chrome will not render a `.bak` over `file://`** — an unknown extension is downloaded, not parsed, and
  the harness times out at `#enterBtn` with no useful error. Copy to a `.html` name before A/B-ing.
- **`el.style.transform` reads back normalised.** §12 writes `translate3d(9.9px,9.9px,0)`; Chrome serialises
  it as `translate3d(9.9px, 9.9px, 0px)` — spaces after the commas, `0` grown to `0px`. A regex written
  against what the source *writes* fails against what the DOM *returns*, and because puppeteer marshals the
  resulting `NaN` across CDP as `null`, the symptom is a `TypeError` in the harness rather than a clean FAIL.
- **`window.requestAnimationFrame` can be patched after load** and the §12 closure still picks it up, because
  the call inside `follow()` is unqualified and resolves against `window` at call time. That is what makes
  "the rAF loop parks when idle" a real measurement (0 calls in 900 ms) rather than an inference from the
  source. Nothing else in the app uses rAF outside a camera tween, so the idle count is clean.
- **A check that cannot run must report itself inconclusive, never pass.** `verify_stage6.js` emulates a
  coarse pointer via `hasTouch`, which is not guaranteed to flip the `pointer` media feature; it asserts
  `matchMedia("(pointer:coarse)")` actually matched *first*, and fails loudly with "INCONCLUSIVE" if it did
  not. A silent green tick on an unexercised path is worse than no check.

- **A rectangle harness that lists what to avoid tests your list, not the layout.** `verify_about.js`
  shipped green while `#aboutBtn` sat on 59% of `#payToggle` and `elementFromPoint` at that button's centre
  returned `aboutBtn` — clicking "Show all" opened the About dialog. It had checked the three rectangles the
  plan's geometry survey named (`#mapCredit`, `#toasts`, `#tabs`) and never asked the general question. A
  screenshot found it in one look. Prefer "nothing interactive is under this element" over a list of things
  that must not be.

  **Second instance, 2026-08-11, and this one hid data rather than a control.** `verify_stage9.js` had
  asserted for four stages that the CC BY credit was *present, rendered and not `display:none`* — the whole
  list of ways a credit can stop being attribution. It had never asked what the box the credit lives in was
  sitting **on top of**. The floating legend covered **Bogoro 100%**, plus half of Tafawa Balewa and slices
  of Dass, Alkaleri and Toro — all in the candidate's own senatorial district — on a board whose entire
  claim is "all 212 wards at once". The general question ("is any LGA under this box?") is now asserted, and
  the same lesson holds: the harness tested the property somebody thought to list, not the one that mattered.

  **And the fix for it had the same shape of bug, caught the same way.** `--map-strip-h` is the band
  `#zoomHint` and the watermark must clear, so it is sized for the tallest case (88px). It was also applied
  as `#legend{min-height:...}`, which quietly inflated the strip to that worst case at **every** width —
  88px at 1280, where the content needs 62 — spending 26px of map height on nothing. Every check stayed
  green, because the invariant ("no LGA under the key") still held; it was `render_mapkey.js` printing
  `strip 88px` at all four widths that gave it away. **A reservation and the thing it reserves for are not
  the same number**, and only one of them belongs on the element.
- **Probe a scroll container at rest AND at scroll-end.** They give different answers, and picking one
  silently halves the check. That measurement is also what chose the fix: padding on `.panel-body` lands
  after the last row and clears the button only at scroll-end, so the reservation has to go on the *panel*,
  which shrinks the scroll viewport instead.
- **A check that has never failed has not been tested.** The general check above was confirmed by setting
  `#rightPanel{padding-bottom:0}` and watching it report `payToggle 59%`, then restoring. Two edits, and the
  difference between a check and a decoration.

  The legend check got the same treatment, and **the break is what chose the widths**. Restoring
  `position:absolute;bottom:12px;left:14px` on `#legend` made it report `Bogoro 100%, Tafawa Balewa 40%,
  Alkaleri 13%` at 1280 — and **nothing at all at 1024 or 390**, because at those widths the map is
  width-constrained and the bottom-left corner is dead space the old box happened to miss. So the mobile
  half of the invariant would have been a green tick over an unexercised path. 500px was added for that
  reason: the single-panel layout there is almost exactly Bauchi's aspect (0.737), the map nearly fills the
  panel, and the break duly reported `Bogoro 80%`. **Break the check before trusting the width you chose to
  run it at**, not just the assertion.

This harness is not decoration. On its first real run it found the defect four stages of static tracing had
missed: **map clicks never selected an LGA.** `svg.setPointerCapture()` in `pointerdown` retargets every
later pointer event to the `<svg>` root, so `ev.target.closest(".lga-shape")` in `pointerup` — which walks
*up* the tree — could only ever return `null`. Present and identical in the v1.0 file, so it had never once
worked; nothing about the source reads as wrong, which is exactly why only a browser could see it. The fix
stashes `ev.target` on `pointerdown`, where it is still trustworthy. Its sibling regression — `#map`'s new
`z-index:1` lifting the map over `.map-overlay` and making `#backBtn` unclickable while still *looking*
correct in a screenshot — was found by the same run.

Three things about `verify_stage3.js` that matter if you extend it:

- Its `EXPECTED[]` table is a **snapshot transcribed by hand** from the pre-Stage-3 file. Do not regenerate
  it from the current file — that turns the test into a tautology that passes regardless of what broke.
- Because it snapshots the **dark** values, Stage 4's palette flip makes the comparison inapplicable. It
  detects this (`--bg` is no longer `#070a10`), prints `skip`, and runs only its structural half. The table
  stays as the record that Stage 3 was clean. **Do not "fix" the skip by regenerating the table.**
- It distinguishes theme tokens (`:root`) from element-scoped custom properties. `--k` is the live zoom
  scale declared on `#map` and rewritten by `applyView()` every frame; it has no fixed value to resolve to.

`verify_stage4.js` exists because contrast fails *quietly* — amber on sand looks fine and measures 3.2:1.
Two of its checks earned their place by catching real bugs during Stage 4: `.crest` never declared a
`color`, so the PRP wordmark inherited `--txt` and would have become dark ink on a red disc; and no single
`--on-status` value clears AA on all three status discs (white fails on amber at 3.25, dark fails on red at
2.71), which is why the avatar now takes a per-status ink. **A token sweep cannot see inherited colour** —
that is the gap this harness covers.

`verify_stage1.js` reads ward counts from `LGA_DEF[i][1].length`. If `LGA_DEF`'s shape changes again, update
that or it will silently stop checking dot placement.

## Generators — run only to regenerate embedded data

| File | Does |
|---|---|
| `gen_geometry.py` | Fetches geoBoundaries ADM2, selects the 20 Bauchi LGAs, derives the state ring by edge parity, emits polyline literals → `geometry.js.txt` / `section2.js` |
| `gen_wards.py` | Scrapes the 20 ward pages, cross-checks, emits `wards.json` + `wards-report.txt` |
| `gen_crest.py` | Turns the campaign's `../PRP.jpg` into the `--prp-emblem` blob: circular alpha mask (the mark is a centred roundel with pure-white corners, so the mask is exact) then a size × palette sweep. **PNG, because the watermark composites onto sand at 7% and genuinely needs alpha** |
| `gen_portrait.py` | Turns the campaign's `../images.jpg` into the `--portrait` blob. **No mask and therefore JPEG**: `#pfc` carries `border-radius:50%`, and a border radius clips the background painting area, so the browser cuts the square to the disc for free. Recentres first (the face sits high in the source), then sweeps 112/128/144 × q72–86 and chooses on measured bytes. **144 is the ceiling** — 46 CSS px at DPR 3 is 138 device px. Also writes `portrait_preview.jpg`; judge the face from that, not from the source |
| `patch_data.py`, `patch_wards.py`, `patch_crest.py`, `patch_portrait.py`, `splice.py` | Splice generated blocks into the HTML with before/after assertions. The two blob patchers replace a single `__PRP_EMBLEM__` / `__PORTRAIT__` placeholder, refuse to run twice, and report the occurrence count — a blob that appears twice is ~10 KB of silent duplication |
| `probe_*.py` / `probe_*.txt` | One-off investigations into specific source-page defects (Bogoro's duplicate ward, the count-fragment bug, markup gaps). Kept as evidence for the fixes documented in `../DATA-SOURCES.md`; not part of any pipeline |
| `index.html.txt` | The pre-overhaul app, kept for reference |

The scrapers are **fail-loud on purpose**. `gen_wards.py` exits non-zero on a bad ward count, a duplicate
name, or a name containing a digit or bracket. Do not soften those into warnings — with no reachable second
source, a quiet partial scrape ships as fiction. See `../DATA-SOURCES.md` §2 for the three real defects
these checks caught.

`FIXUPS` in `gen_wards.py` corrects source-page typos by `(lga, index)` and re-asserts the original text
before replacing it. **Do not add entries on a hunch** — each one is verified against INEC's directory first.

## Collateral — the one exception to "nothing here ships"

`pitch.html` is neither app code nor a harness. It is the **source of the two-page sales PDF**,
`../Shehu-Buba-2027-Command-Center.pdf`, written for the principal on 2026-08-08. The PDF is the artefact
that actually leaves this machine, so treat the HTML as the master and re-print it:

```powershell
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --no-pdf-header-footer `
  --print-to-pdf="D:\ShehuBubaApp\Shehu-Buba-2027-Command-Center.pdf" "file:///D:/ShehuBubaApp/_build/pitch.html"
```

`--no-pdf-header-footer` drops Chrome's injected URL and timestamp; without it the page carries a
`file:///D:/...` line, which on a client document is worse than ugly. The two-page cap is a requirement
rather than an outcome, and nothing enforces it, so count pages after any edit:

```powershell
$t=[Text.Encoding]::Latin1.GetString([IO.File]::ReadAllBytes("D:\ShehuBubaApp\Shehu-Buba-2027-Command-Center.pdf"))
([regex]::Matches($t,'/Type\s*/Page[^s]')).Count
```

The rules governing its **wording** are in `../CLAUDE.md` under "The pitch document" and are not cosmetic:
the document asserts the app's hard constraints — no manual colour override, duration-only call records,
no network, real map over simulated agents — to a reader who cannot check them. It also deliberately omits
the ₦75,000 stipend figure. Read that section before changing a sentence.

It embeds no image and requests nothing; the typeface is a Georgia/Times system fallback, so the render is
reproducible on this workstation without any asset.
