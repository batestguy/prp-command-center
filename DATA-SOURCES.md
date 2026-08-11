# Data sources

Everything on screen is either **real reference data embedded at build time** (LGA boundaries, ward names,
polling-unit counts) or **simulated** (agent names, phone numbers, report times, stipend status). This file
records which is which, where the real parts came from, and what is legally required when redistributing them.

Last verified **2026-08-04**.

---

## 1. LGA boundaries — GRID3 via geoBoundaries

| | |
|---|---|
| Dataset | geoBoundaries `gbOpen / NGA / ADM2` |
| Upstream authority | **GRID3 Nigeria — Local Government Area Boundaries** |
| Licence | **CC BY 4.0** |
| Build hash | `9469f09` |
| Vintage | 2022 boundaries; geoBoundaries build dated December 2023 |
| Coverage | 774 Nigerian LGAs; all **20 Bauchi** LGAs matched |

### Attribution is a licence obligation

CC BY 4.0 permits embedding and redistribution **only with attribution**. The required credit is:

> LGA boundaries: GRID3 Nigeria via geoBoundaries (CC BY 4.0)

**It is now in the UI** (Stage 9, 2026-08-08) as `#mapCredit`, inside the map legend box at bottom-left,
alongside the honesty line *"Real LGA boundaries · real ward names · **indicative** ward positions."* The
expanded provenance also appears in the dossier's `.ds-src` paragraph. **Do not remove either, and do not
let the map credit become `display:none` at any width** — `verify_stage9.js` fails on all three.

Three placement decisions that are load-bearing rather than cosmetic, because each one is a way the credit
could quietly stop being attribution:

- **Inside the legend's `--overlay` box, not floating on the map.** A credit painted straight onto the SVG
  sits over whatever LGA fill is beneath it, and on a red one it stops being readable. A licence notice
  cannot be conditionally legible.
- **Not in the bottom-right corner.** That is `#zoomHint`, which is `display:none` below 960px — and at
  390px the panel is 374px wide while the legend box is already 299px, so nothing fits beside it anyway.
  `verify_stage9.js` asserts `#zoomHint` *is* hidden at 390 as a control, precisely to prove that width
  really does hide things, and then asserts the credit is not.
- **Not solely in the dossier.** The dossier is a collapsed `<details>`; a notice nobody can see without
  opening a drawer is not "reasonable to the medium". The dossier copy is the expanded form, not the
  discharge of the obligation.

### What was embedded, and at what fidelity

Each of the 20 Bauchi LGAs is a **single simple polygon, one ring, no holes, no islands** — which is why
`lga.cell` stays one flat `[x,y]` array and the whole of §6 (hit-testing, path building, selection rings)
needed no changes when the fake geometry was swapped out.

- 4,528 vertices total, from 105 (Jama'Are) to 375 (Itas/Gadau)
- Encoded with **Google polyline at 1e3 precision** — ~0.001° ≈ 110 m, against one SVG unit ≈ 330 m, so
  the quantisation is sub-pixel
- **9.1 KB** encoded, full fidelity
- State bbox: lon 8.745–11.009, lat 9.447–12.532 (aspect 0.721)

**No further simplification is applied, deliberately.** Running RDP at 0.003° would halve the vertex count
(2,126 verts / 5.5 KB) and it would be a bug. geoBoundaries is *topologically* simplified: neighbouring
polygons share identical border vertices — measured, 1,661 of 2,834 unique vertices appear in more than one
polygon, and Bogoro/Tafawa-Balewa alone share 124 exact vertices. Independent per-polygon RDP gives each
side of a shared border a different vertex set, opening gaps and overlaps up to ~330 m, which at the 6%
minimum zoom becomes visible slivers between LGAs. 9.1 KB is cheap. Take the file as-is.

(Pairs reporting zero shared vertices, e.g. Bauchi/Dass, are simply not adjacent.)

### The state silhouette is derived, not downloaded

ADM1 (state boundary) was fetched and measured against ADM2, then **rejected**: 96.6% of its vertices
matched ADM2 exactly, but the worst disagreement was 0.00608° ≈ 675 m ≈ 30 px at maximum zoom — a visible
double line where the state edge and the LGA edge diverge.

`STATE_RING` is instead **derived from the 20 LGA rings by edge parity**: an edge used by exactly one
polygon lies on the union boundary. This yields exactly one closed loop — 1,198 edges, every vertex at
degree 2 — and it matches the LGA edges *by construction* rather than by luck.

### Encoding gotcha

Google polyline output uses characters 63–126, which includes `\` (92) and `` ` `` (96). The generator
escapes backslashes and the literal must be an ordinary `'…'` string, **never a template literal**.

### Name mapping (build-time only)

geoBoundaries and the app spell four LGAs differently. The join happens in the throwaway Python, not at
runtime, so the app keeps its display spellings.

| App display | geoBoundaries | Note |
|---|---|---|
| `Dambam` | `Dambam` | The v1.0 blueprint and medianigeria both say "Damban" — a genuine typo. Real data forced the correction. |
| `Tafawa Balewa` | `Tafawa-Balewa` | Hyphenated upstream |
| `Jama'are` | `Jama'Are` | Capital A upstream |
| `Itas/Gadau` | `Itas/Gadau` | Matches |

---

## 2. Ward names — 212, real

Bauchi has **212 INEC registration areas (wards), 10–12 per LGA.** All 212 names in `LGA_DEF` are real.

Scraped from `medianigeria.com/<lga>-l-g-a-polling-units-wards/`, one page per LGA, indexed from
`/bauchi-state-polling-units-wards/`. That site republishes INEC's polling-unit listing.

**No second source was reachable for the ward lists.** eduweb returned 403, `inecnigeria.org` failed TLS
certificate validation, and `inecelectionresults.ng` refused connections. INEC's own PDFs were consulted
only indirectly, through search results — they were never fetched. That asymmetry is why the checks below
exist: with no fallback to diff against, a short or malformed scrape would have shipped as fiction.

### The blueprint's 323 was impossible

`First instructions.txt` §5.1 asks for "~323 wards, 5 to 15 per LGA". 20 × 15 = 300. The figure is
arithmetically unreachable by its own constraint. The app previously invented 323 ward names from a shared
71-name pool, giving Toro 23 wards when Toro has 11. **212 is a deliberate, user-approved correction.**

### Checks that hold the scrape up

- **212 total** — fatal if missed
- **10–12 per LGA** — fatal
- **No ward name contains a digit or bracket** — see defect 1 below
- **No duplicate name within an LGA** — see defect 2
- **Toro spot-check, 11/11** against an independently verified list: Toro/Tulai, Tilden Fulani, Ribina,
  Mara/Palama, Rauta/Geji, Jama'a/Zaranda, Lame, Rahama, Tama, Wonu, Zalau/Rishi

A page's own "(N Wards )" declaration is **reported, never enforced** — Jama'are's page says 3 and lists 10.

### Three source defects found and fixed

1. **Count fragments masquerading as ward names.** The count-line filter was anchored, so
   `(13 Polling Booths ))`, `(12 Polling Booths )<br>r` and a countless `(Polling Booths )` were accepted
   *as ward names*, burying the real **Wahu** (Darazo), **Gar** (Alkaleri) and **Baraza** (Dass). Now
   matched by substring search, with the "no digits or brackets" assertion as a backstop.
2. **Bogoro prints `BOGORO C` twice.** INEC's directory lists the set as Bogoro A/B/C/**D** + Boi A/B/C +
   Lusa A/B/C, so the second is a typo. Corrected through an indexed `FIXUPS` table that re-asserts the
   original page text first, so it can never silently match a different row after the page changes.
3. **Markup is not uniform across pages.** Most LGAs use `<p><b>Ball Ward</b></p>`; Bogoro uses
   `<p>Bogoro A</p><p>(13 polling both)</p>` — no bold, no "Ward" suffix, "both" not "booths". Keying off
   `<b>`/`<strong>` or the word "Ward" returned **0 wards for Bogoro** and lost 23 wards overall. The
   parser now keys off the structural invariant: **one table per ward**, walking back to the first
   paragraph that is not a count line.

### There are no ward boundaries

geoBoundaries **ADM3 returns 404** for Nigeria, and INEC ward shapefiles are not public at any level. So:

> **Real LGA boundaries · real ward names · indicative ward positions.**

Ward dots are placed by farthest-point sampling over a seeded interior grid inside the real LGA polygon.
They are stable across redraws and always inside the correct LGA, but they are **not** surveyed ward
centres and must never be presented as such.

---

## 3. Polling units — 5,421 counted, 5,285 published

`LGA_DEF` stores a real per-LGA polling-unit count; `TOTAL_PU` is derived by summing them, so the KPI
always equals the sum of its parts.

| Figure | Total | Of which new |
|---|---|---|
| Counted row-by-row from the listing | **5,421** | 1,352 marked "NEW PU" |
| INEC published figure for Bauchi | 5,285 | 1,349 (2022 expansion) |
| Delta | **+136** | +3 |

**The app uses 5,421.** The near-exact agreement on the expansion count (1,352 vs 1,349) indicates the
parse is sound and that the republished listing itself carries the surplus — most likely duplicated or
subsequently-added rows. Reporting 5,285 while storing per-LGA counts that sum to 5,421 would put a
self-contradicting number in front of the candidate; reporting the sum keeps the KPI internally
consistent and this file carries the discrepancy.

If a later revision prefers the published figure, change the per-LGA counts too — never the total alone.

---

## 4. Simulated, not real

Everything else. Agent names, phone numbers, `lastReport` timestamps, stipend amounts and payment status,
the live feed, and all call activity are generated by `mulberry32(20270311)` in §3 — deterministic, so
every reload produces the same board. The running simulation deliberately uses unseeded `Math.random()`.

The `.demo-note` on the login screen states this to the user and is to be kept verbatim.

---

## 5. Campaign facts used in the UI

Verified; do not extend beyond these without checking.

- **Senator Shehu Buba Umar** — Bauchi South Senatorial District, 10th National Assembly;
  Chairman, Senate Committee on National Security & Intelligence
- Born **2 October 1976, Nabordo village, Toro LGA**. Nabordo sits in Toro's **Jama'a/Zaranda** ward —
  confirmed by multiple "NABORDO NORTH/SOUTH" polling units in that ward's listing
- Youth supporters call him **"Mujaddadi"** — *The Reformer*
- **Defected APC → PRP around 8 July 2026**; now PRP governorship candidate for 2027 Bauchi.
  **Wikipedia still lists him as APC — it is stale. Do not use it for party affiliation.**
- **PRP** — founded 27 September 1978, founder Mallam Aminu Kano, social-democratic, colours red/white/black
- **Bauchi South** (his district, verified): Alkaleri, Kirfi, Bauchi, Bogoro, Dass, Tafawa Balewa, Toro.
  Bauchi North (7) and Central (6) are consistent with the arithmetic but **not yet fully verified** —
  confirm before displaying zone tallies.

### The PRP emblem — campaign-supplied, not reconstructed

The app's crest and map watermark are the **real party mark**, supplied by the campaign as
`D:\ShehuBubaApp\PRP.jpg` on 2026-08-07 (1400×1400 RGB, 155,910 bytes). `PRP.jpg` is a source asset: it
stays in the folder and **does not ship**. Only the processed bytes are embedded.

An earlier plan called for hand-redrawing the emblem, on the reasoning that Wikipedia's
`People's Redemption Party flag.png` is a non-free upload. **That plan was withdrawn, and the reasoning
behind it was wrong twice over:**

- **The design could not be verified from any reachable source.** The Wikipedia file is marked
  copyrighted and carries no visual description; INEC's party page *and* the PRP Constitution & Manifesto
  PDF — the two documents that would describe the flag formally — both fail TLS certificate validation
  (the same INEC failure recorded in §2); `prpng.org` serves the mark only as an unreadable
  `cropped-prp.png`. Redrawing would have meant **inventing a registered party symbol**.
- **Redrawing would not have cured the licence anyway.** Copyright attaches to the *design*, not the
  file. A faithful redraw is a derivative of the same copyright.

The design, recorded here so it is on the record that no part of it was invented:

> A **roundel**. Outer white ring, thin black circles inside and out, carrying **PEOPLE'S REDEMPTION
> PARTY** arced over the top and **\*SINCE 1978\*** arced along the bottom, in black. Inner disc in three
> equal horizontal bands — **red / white / black**, top to bottom. A **black barrel key** lies across the
> white band, bow to the left, bit to the right; the key is the party's symbol, the "redemption" motif.
> **PRP** in heavy white sans-serif on the black band.

**Processing** — `_build/gen_crest.py`, throwaway, fixes two defects that make a raw drop-in impossible:

| Defect | Fix |
|---|---|
| JPEG has no alpha, so at `opacity:.07` the watermark paints a pale **square**, not a roundel | Circular alpha mask, drawn at 4× and downsampled so the rim antialiases. The mark is centred in a square with pure-white corners, so the mask is exact rather than approximate |
| 156 KB against a 95 KB app, and base64 inflates by a further ~33% | Crop to the ink bounding box, downscale, quantise |

Achieved: **320×320, palette-32, 7,652 bytes → 10,226 base64**, against a 14 KB budget. Two measurements
worth keeping, because both are counter-intuitive:

- **32 colours compressed better than 16** (10,204 vs 12,660 base64). Harsher dithering costs more than
  the smaller palette saves. The size × palette sweep was run, not guessed; `gen_crest.py` prints it.
- The ink bounding box is **1262×1279, not square** — JPEG ringing on the arced ring text. The mask
  radius is the *average* of the two: `max/2` leaves a white crescent inside the rim, `min/2` clips the
  outer black circle at top and bottom.

It ships as **one blob with two uses** — the login crest and the map watermark both read
`var(--prp-emblem)`, so there is no second copy to fall out of sync. The whole data URI lives inside
`:root` because custom properties do not cascade into a data URI's own document: the emblem's colours are
necessarily literal, and keeping them in `:root` is what satisfies `verify_stage3.js`'s "no colour literal
outside `:root`" rule. `verify_stage5.js` asserts the blob appears exactly once.

### The candidate's portrait — embedded in Stage 10, and here is exactly what it is

Stage 6's follower badge (`#pfc`, §12) shipped a **placeholder monogram, "SB"**, because no reachable
public source could be tied to Senator Buba. On **2026-08-08 the user placed `images.jpg` in this folder
and said it is the candidate**, and that is what discharged the blocker — the same mechanism that resolved
the party emblem when the campaign supplied `PRP.jpg`. The failed research is kept below because it is the
record of *why a plausible-looking URL was not enough*, and that reasoning outlives the file.

**State the provenance honestly, because it is weaker than the emblem's:**

| | |
|---|---|
| File | `images.jpg` — 225×225 RGB JPEG, 7,649 bytes, placed 2026-08-08 |
| Attribution | **The principal's own account.** The user supplied it and identified the subject. |
| Primary source | ❌ **none.** `images.jpg` is a browser's default save name for a web image, so the original publisher is unknown. This is *"he says it is him"*, not a sourced primary. |
| Redistribution licence | ❌ **not established.** Nothing here grants a right to circulate the photograph. |
| Consequence | Fine for a demo the campaign runs. **Before this build is circulated externally, obtain an owned original** — a photo the campaign holds the rights to. That is a note, not a blocker. |

Encoding (`_build/gen_portrait.py`, swept not guessed — the table is in its output): recentred crop at
94% of the frame lifted 6% to put the face on the disc's centre, then **144×144 JPEG q86 → 6,645 bytes →
8,860 base64**, 1,380 under a 10 KB budget. 144 is the ceiling on purpose: the disc is 46 CSS px, so at
DPR 3 it is 138 device px and anything larger is bytes nobody can see. `verify_stage6.js` reads the JPEG's
own SOF marker and fails above 144.

**No circular mask, and therefore JPEG rather than PNG.** `#pfc` already carries `border-radius:50%`, and
a border radius clips the background painting area — the browser cuts the square to the disc for free.
The Stage 6 plan text called for an alpha mask; it was written before the disc had a radius. The emblem
above *is* masked, because it composites onto sand at 7% opacity and genuinely needs transparency.

`_build/patch_portrait.py` splices the blob into `--portrait`; `verify_stage6.js` asserts it appears
exactly once and that `#pfc` layers it over `--crest-grad` in a single `background` shorthand.

#### The research that failed first (2026-08-07) — kept as the record

This section previously recommended the NASS official parliamentary portrait at
`nass.gov.ng/themes/newnass/images/mps/652.jpg` as "the more defensible primary source"; that
recommendation was **tested on 2026-08-07 and withdrawn.**

What was actually measured (`_build/probe_portrait.js` retains the probe):

| Check | Result |
|---|---|
| `…/mps/652.jpg` reachable | ✅ HTTP 200, 61,921 bytes, real JPEG (`ff d8 ff e0`) |
| Control: `…/mps/99999.jpg`, `…/mps/abc.jpg` | ✅ both **404**, so the 200 is meaningful and 652 is a real slot |
| The id → person mapping | ❌ **never established** |
| `/senators`, `/members/senators`, `/mp/senate`, `/mp/profile/652` | all return the **same** 164,916-byte shell |
| That shell contains "Buba" or "652" | ❌ neither |
| Rendered in real Chrome (roster is client-side now) | ❌ every one of those URLs paints the **homepage**; 6 MP images load (513, 92, 433 …), none of them 652 |
| A NASS profile URL from web search | ❌ none; third-party `orderpaper.ng` uses a different id scheme entirely (`Umar-Shehu-Buba-130`) |

So the `mps/<id>.jpg` pattern is real and 652 exists — but **"a real slot" is not "the right man's face"**,
and a campaign dashboard carrying a photograph of the wrong person is not a defect you can ship past.

The licence is unsettled independently of that. Nigerian government works carry **no automatic
public-domain status**, so a NASS portrait is not free to embed merely because it is official — the same
obstacle the campaign resolved for the emblem by supplying `PRP.jpg` directly. A news photograph is worse:
that is the **publisher's** copyright.

**To replace it** with a rights-cleared original: drop a square-ish photo in this folder, point
`gen_portrait.py`'s `SRC` at it, rerun it and `patch_portrait.py`. Nothing else moves — the disc, the
shadow, the geometry and every guard in §12 stay untouched.

---

## 6. Language — which Hausa is the campaign's, and which is ours

The app is bilingual in two groups, and **the difference between them is the point of this section.**
`STR` in §1 is the single table; `bi(key)` renders `English <span lang="ha">Hausa</span>` and silently
emits English alone when no `ha` exists.

**Group A — the campaign's own words.** These came with the brief. Do not touch them.

| Term | Hausa | Status |
|---|---|---|
| Ward | *Unguwa* | ✅ campaign-supplied (project blueprint) |
| LGA | *Karamar Hukuma* | ✅ campaign-supplied |
| Paid | *An biya* | ✅ campaign-supplied |
| Partial | *Rabin biya* | ✅ campaign-supplied |
| Unpaid | *Ba a biya ba* | ✅ campaign-supplied |

**Group B — chosen by us, Stage 10, 2026-08-08.** The user's instruction was *"take the best decisions
about the hausa words"*, so these three are a delegated judgement, **not** anything the campaign said.
**If a Hausa speaker reviews one thing in this app, it should be these three rows.**

| Term | Hausa | Literally | Why this one |
|---|---|---|---|
| Reporting | *Yana kai rahoto* | "he is delivering reports" | Describes the act, in the words a supervisor would use of an agent who is filing. A one-word rendering would read as a system state rather than a person's behaviour. |
| At risk | *Ya yi shiru* | "he has gone quiet" | What the yellow state **actually means here** — 24–48 h with no report. A literal "at risk" implies danger to the agent; this is the field reading, and it is more useful to a ward organiser. |
| Critical | *Mawuyacin hali* | "critical condition / dire straits" | The ordinary set phrase. The only one of the three that is idiom rather than construction. |

Register was chosen deliberately: plain field Hausa over clinical/administrative Hausa, because the
audience is ward organisers, not a ministry. Note the masculine `ya`/`yana` — agents are individuals and
the roster names are mixed, so this is the generic-masculine convention rather than a claim about any
particular agent. **A campaign correction supersedes all three**, and it is a one-line edit each in `STR`
plus the matching string in `verify_stage7.js`.

**The earlier refusal, and why it was right to refuse before being told.** Through Stage 9 the triad
carried `en:` only, and `verify_stage7.js` *failed if it grew a `ha:`*. Hausa invented unprompted by a
language model for a Hausa-speaking principal is the same failure as a reconstructed party emblem or an
unidentified face: plausible, unverifiable, and wrong in front of the only audience that would notice.
What changed in Stage 10 is not the reasoning — it is that the user, who can carry the words to the
campaign, told us to decide. **The guard was inverted rather than deleted:** it now fails unless the triad
carries those three strings byte-exactly, so an unreviewed "improvement" still cannot land by accident.
The `/* — chosen, not supplied — */` rule inside `STR` is asserted too, because merging the eight into one
list is how this whole distinction quietly disappears.

Hausa therefore appears at **four sites** — the payment key, the modal location line (`#mLoc`), the modal
stipend pill, and the modal status pill (`#mStatus`). Everything else stays English: "Ward status",
"Executive summary", "Local Governments" and the KPI captions each need vocabulary nobody has supplied,
and Stage 10 did not change that. The **ward tooltip** renders `STR[STATUS_KEY[s]].en` — English out of
the same table — because it is 230 px wide and already carries the stipend on that row, so the Hausa would
wrap it. It reads the word from `STR` rather than keeping its own copy.

**`Mujaddadi`** (header tagline and dossier) is not a translation — it is the name his youth supporters use,
glossed in the dossier as *the Reformer*. It is in the verified-facts list, so it is `lang="ha"` tagged but
not part of `STR`.

### Mottos

`MOTTOS[0]` — *"Bauchi Peoples Redemption – Rescue & Rebuild"* — is the blueprint's own line
(`First instructions.txt`), reproduced with the **en-dash (U+2013)** the spec specifies. The file shipped
with an em-dash (U+2014); Stage 7 corrected it and the harness asserts the codepoint, because the two are
indistinguishable by eye and that is exactly how the drift happened.

The other four are the **real PRP slogans**, taken from `prpng.org` during the Stage 5 emblem research and
recorded there: *Redemption for Every Nigerian* · *Justice · Equality · Democracy* · *People's Power ·
National Unity* · *Victory To The People*. None is invented.

The Aminu Kano quotation in the dossier — *"In the last analysis, the people are the motive power of
history."* — is from the verified-facts list, as are the 27 September 1978 founding date and the
social-democratic / red-white-black description.

---

## 7. Senatorial districts — verified for Stage 8

`ZONES` (§3) splits the 20 LGAs into the three districts. The plan carried this as an open research item
for six stages, with the note that *a wrong senatorial district in front of him is the worst possible
error here*, so the evidence is recorded in full.

| Zone | LGAs | Wards | Polling units |
|---|---|---|---|
| Bauchi North | Zaki, Gamawa, Itas/Gadau, Katagum, Jama'are, Shira, Giade | **74** | 1,666 |
| Bauchi Central | Misau, Dambam, Darazo, Ningi, Warji, Ganjuwa | **63** | 1,455 |
| Bauchi South *(the candidate's own)* | Kirfi, Alkaleri, Bauchi, Toro, Dass, Tafawa Balewa, Bogoro | **75** | 2,300 |
| | **20** | **212** | **5,421** |

Four lines of evidence, in descending order of strength:

1. **South is stated verbatim by a second source.** `naijadetails.com/senators-representing-bauchi-state/`
   gives "Bauchi, Toro, Bogoro, Tafawa Balewa, Alkaleri, Kirfi, and Dass" — matching the list the project
   already held.
2. **Central is attributed to three federal constituencies** — Misau/Dambam, Darazo/Ganjuwa, Ningi/Warji —
   which is exactly the 6-LGA set above.
3. **The twelve federal constituencies nest cleanly and cover all 20 LGAs exactly once.** A constituency
   never straddles a senatorial boundary, so with South and Central fixed, North is the forced remainder.
4. **A ward-count checksum.** `wikkitimes.com` describes Senator Bulkachuwa as representing "7 LGAs and 74
   wards of Bauchi North Senatorial District". Summed from this project's own real per-LGA counts, the
   North set above is **exactly 74** — a number not available to whoever wrote either source's list.

**Point 4 is corroboration, not derivation, and must not be quoted as proof.** 74 is not a unique solution
over the constituency arithmetic alone; other 7-LGA groupings also total 74. What fixes the partition is
(1)+(2) pinning two zones, with (3) forcing the third and (4) agreeing.

Two sources that could *not* settle it, recorded so nobody re-walks them: `manpower.com.ng`'s
senatorial-zone page returns **403**, and the Bauchi State Government "About Us" page names the three
zones but **does not enumerate their LGAs**. There is no Wikipedia article for the individual districts.

**Do not rebuild `ZONES` from `LGA_DEF` indices.** `LGA_DEF` is ordered roughly north→south, so the three
zones happen to fall out as the contiguous blocks 0–6 / 7–12 / 13–19. That is an artefact of the scrape
order. A future ward-data regeneration could reorder it and silently rezone the state, which is why
`ZONES` is declared by name and **throws at load** on an unknown name, a duplicate, or a ward sum ≠ 212.

---

## 8. The About dialog — two real names and two real phone numbers

Added 2026-08-11. `#aboutScrim` credits the two people who built the system:

| Name | Role | Phone |
|---|---|---|
| Ibrahim Ahmad Aliyu | Statistician, Data Scientist | 08063055347 |
| Jerry Bannister Zachary | Statistician, Data Scientist | 07061674831 |

**These are real people and real, dialable numbers**, supplied directly by the user on 2026-08-11. That is
the whole reason this section exists, because the distinction is invisible in the source: every other name
and every other phone number in `prp-command-center.html` is `mulberry32(20270311)` output from §3, and
§4 above says so in general terms. A reader who has absorbed "the agents and their figures are simulated"
will read `<a href="tel:08063055347">` the same way — and be wrong.

Practical consequences:

- **They render as `tel:` links.** A `tel:` href makes no network request, so the zero-request rule is
  untouched (`verify_about.js` asserts this at both widths). But it *does* mean a click dials on a phone.
- **Do not fold them into the simulated roster or the CSV export.** They are not agents; they have no ward,
  no status and no stipend, and nothing in §3 or §10 touches them.
- **`Statistician`, not `Statistican`.** The original request carried the typo; the harness fails on it,
  because a misspelt job title in the one place the developers are named is not a small thing.
- The user supplied names, roles and numbers only. **No further identifying detail was inferred or looked
  up**, in either direction — same rule as the portrait in §5.

The dialog's closing line — *"A working demonstration — the boundaries and ward names are real, the agents
and their figures are simulated"* — restates the login `.demo-note` and the pitch document's honesty
paragraph. Those three must keep saying the same thing; see `CLAUDE.md`, "The pitch document".

---

## 9. Reproducing any of this

The generators live in `_build/` and **do not ship**. See `_build/README.md`. They are throwaway: run them
with `C:\Python314\python.exe`, check the report they print, then patch the HTML. The app itself makes
**zero network requests** at runtime and must continue to.
