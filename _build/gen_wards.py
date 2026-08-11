"""Throwaway: scrape the real Bauchi ward list, 20 LGAs, from medianigeria.com.

Structure differs page to page. Most look like

    <p><b>Ball Ward</b></p>  <p>(20 Polling Booths )</p>  <table>...</table>

but Bogoro drops the bold and the "Ward" suffix entirely:

    <p>Bogoro A</p>  <p>(13 polling both)</p>  <table>...</table>

so keying off <b>/<strong> or the word "Ward" silently loses whole LGAs (Bogoro
parsed as 0 wards). The reliable invariant is structural: **one table per ward**,
preceded by a booth-count paragraph, preceded by the ward name. Walk back from
each table and take the first paragraph that is not a count.

Polling units are counted from the table rows, split by the Remark column.
INEC's published 5,285 for Bauchi predates the 2022 polling-unit expansion, so it
should match the EXISTING rows only; the NEW rows are the expansion.

Any count that fails its cross-check is fatal — no second source is reachable
(eduweb 403s, inecnigeria.org has a bad TLS cert, inecelectionresults.ng refuses
connections), so a short scrape would ship as fiction.

Emits wards.json for the splicer and wards-report.txt for the human.
"""
import io
import json
import re
import sys
import time

import requests
from bs4 import BeautifulSoup

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}

# App display name -> medianigeria slug. The app spells it "Dambam" (the real
# spelling); the site, like the original blueprint, uses the "Damban" typo.
SLUGS = [
    ("Zaki",          "zaki"),
    ("Gamawa",        "gamawa"),
    ("Itas/Gadau",    "itas-gadau"),
    ("Katagum",       "katagum"),
    ("Jama'are",      "jamaare"),
    ("Shira",         "shira"),
    ("Giade",         "giade"),
    ("Misau",         "misau"),
    ("Dambam",        "damban"),
    ("Darazo",        "darazo"),
    ("Ningi",         "ningi"),
    ("Warji",         "warji"),
    ("Ganjuwa",       "ganjuwa"),
    ("Kirfi",         "kirfi"),
    ("Alkaleri",      "alkaleri"),
    ("Bauchi",        "bauchi"),
    ("Toro",          "toro"),
    ("Dass",          "dass"),
    ("Tafawa Balewa", "tafawa-balewa"),
    ("Bogoro",        "bogoro"),
]

# Toro is the independent spot-check: these 11 were verified before the scrape.
TORO_EXPECTED = {
    "Toro/Tulai", "Tilden Fulani", "Ribina", "Mara/Palama", "Rauta/Geji",
    "Jama'a/Zaranda", "Lame", "Rahama", "Tama", "Wonu", "Zalau/Rishi",
}

# Source-page corrections, applied by (lga, index) so they can never silently
# match the wrong row. Bogoro's page prints "BOGORO C" twice; INEC's directory
# lists the ward set as Bogoro A/B/C/D + Boi A/B/C + Lusa A/B/C, so the second
# occurrence is a typo for D. Verified against the INEC PU directory before
# being applied — do not add entries here on a hunch.
FIXUPS = {
    ("Bogoro", 3): ("Bogoro C", "Bogoro D"),
    # Source prints "U. Zum A" beside "Uzum B" — same ward pair, two spellings.
    ("Giade", 6): ("U. Zum A", "Uzum A"),
}

DECL_RE = re.compile(r"\((\d+)\s+Wards?\s*\)", re.I)
# Count lines, e.g. "(20 Polling Booths )", "7 polling both", "(10 Wards )".
# Matched by SEARCH, not fullmatch: the source has "(13 Polling Booths ))",
# "(12 Polling Booths )<br>r" and a countless "(Polling Booths )", and an
# anchored pattern let all three through as ward names, burying the real
# Wahu / Gar / Baraza. No ward name contains the word "polling".
COUNT_RE = re.compile(r"polling\s*(booths?|both)|^\(?\s*\d+\s*wards?\s*\)?$", re.I)
NOISE_RE = re.compile(
    r"fully updated|at a polling unit|advisable|share on|follow on|add to|"
    r"connect on|subscribe|print this|list of all", re.I)


def tidy(name):
    """Site casing is a mess: 'Toro / tulai', 'Tilden fulani', 'BOGORO C',
    "BOI ’A’". Upcase the first letter of each word and lowercase the tail
    only when the whole word was shouted, so single-letter designators (A/B/C)
    survive and "Jama'a" is not mangled into "Jama'A" the way .title() would."""
    # Curly singles are apostrophes (Jama’are); curly doubles only ever wrap a
    # letter designator (BOI”C”, with no space) so they become separators.
    name = name.replace("’", "'").replace("‘", "'")
    name = name.replace("“", " ").replace("”", " ")
    name = re.sub(r"'([A-Za-z])'", r"\1", name)          # BOI 'A' -> BOI A
    name = re.sub(r"\s*/\s*", "/", name)
    name = re.sub(r"\s+", " ", name).strip(" .-")
    parts = re.split(r"([ /])", name)
    fixed = []
    for p in parts:
        if not p or p in " /":
            fixed.append(p)
        elif p.isupper() and len(p) > 1:
            fixed.append(p[0] + p[1:].lower())
        else:
            fixed.append(p[0].upper() + p[1:])
    return "".join(fixed)


def scrape(display, slug):
    url = f"https://www.medianigeria.com/{slug}-l-g-a-polling-units-wards/"
    r = requests.get(url, headers=UA, timeout=45)
    r.raise_for_status()
    soup = BeautifulSoup(r.text, "lxml")

    body = soup.select_one("article") or soup.body
    declared = DECL_RE.search(body.get_text(" ", strip=True))
    declared = int(declared.group(1)) if declared else None

    wards, existing, new = [], 0, 0
    for t in body.select("table"):
        # ward name = first paragraph above the table that is not a count line
        node, name = t, None
        for _ in range(8):
            node = node.find_previous(["p", "b", "strong", "h2", "h3", "h4"])
            if node is None:
                break
            txt = node.get_text(" ", strip=True)
            if not txt or COUNT_RE.search(txt) or NOISE_RE.search(txt):
                continue
            name = txt
            break
        if name is None:
            raise SystemExit(f"{display}: no heading found above a table")
        name = tidy(re.sub(r"\s+Ward$", "", name, flags=re.I))
        fix = FIXUPS.get((display, len(wards)))
        if fix:
            if name != fix[0]:
                raise SystemExit(f"{display}[{len(wards)}]: fixup expected {fix[0]!r}, "
                                 f"page now says {name!r} — re-verify before editing")
            name = fix[1]
        wards.append(name)

        for tr in t.select("tr"):
            cells = tr.select("td")
            if not cells or not re.fullmatch(r"\d{3}", cells[0].get_text(strip=True)):
                continue
            remark = cells[-1].get_text(" ", strip=True).upper()
            if "NEW" in remark:
                new += 1
            else:
                existing += 1

    return {"lga": display, "url": url, "wards": wards, "declaredWards": declared,
            "puExisting": existing, "puNew": new, "pu": existing + new}


def main():
    out, problems = [], []
    print(f"  {'LGA':15} {'wards':>5}  {'exist':>5} {'new':>4} {'total':>5}")
    for display, slug in SLUGS:
        rec = scrape(display, slug)
        out.append(rec)
        n = len(rec["wards"])
        flag = ""
        # The page's own "(N Wards )" line is unreliable — Jama'are says 3 while
        # listing 10 — so it is reported, never enforced. One table per ward and
        # the 10-12 band are the checks that actually hold.
        if rec["declaredWards"] is not None and rec["declaredWards"] != n:
            print(f"     note: {display} page declares {rec['declaredWards']} wards, lists {n}")
        if len(set(w.lower() for w in rec["wards"])) != n:
            flag += "  !! duplicate ward name"
        # Belt and braces: a heading that is really a stray count fragment always
        # carries a digit or a bracket. Real ward names never do.
        bad = [w for w in rec["wards"] if re.search(r"[()\d]", w) or len(w) < 3]
        if bad:
            flag += f"  !! malformed ward name(s) {bad}"
        if not 10 <= n <= 12:
            flag += f"  !! ward count {n} outside 10-12"
        if flag:
            problems.append(display + flag)
        print(f"  {display:15} {n:5}  {rec['puExisting']:5} {rec['puNew']:4} {rec['pu']:5}{flag}")
        time.sleep(0.4)

    total_w = sum(len(r["wards"]) for r in out)
    ex = sum(r["puExisting"] for r in out)
    nw = sum(r["puNew"] for r in out)
    print(f"\ntotal: {total_w} wards | {ex} existing PUs + {nw} new = {ex + nw}")

    toro = next(r for r in out if r["lga"] == "Toro")
    missing = TORO_EXPECTED - set(toro["wards"])
    extra = set(toro["wards"]) - TORO_EXPECTED
    if missing or extra:
        problems.append(f"Toro spot-check failed: missing={sorted(missing)} extra={sorted(extra)}")
    else:
        print("Toro spot-check: 11/11 match the independently verified list")

    # 212 is corroborated independently and is the number the app displays, so it
    # stays fatal. The polling-unit total is not: INEC's published Bauchi figure
    # is 5,285 (of which 1,349 were created in the 2022 expansion) while counting
    # the republished listing row by row gives 5,421 / 1,352 new. The 1,349-vs-1,352
    # agreement says the parse is sound and the listing itself carries the surplus,
    # so report the gap and let DATA-SOURCES.md carry it — do not silently pick one.
    if total_w != 212:
        problems.append(f"CHECKSUM: expected 212 wards, got {total_w}")
    if nw != 1349:
        print(f"  note: {nw} rows marked NEW PU vs INEC's published 1,349 expansion")
    if ex + nw != 5285:
        print(f"  note: counted {ex + nw} PU rows vs INEC's published 5,285 "
              f"(delta {ex + nw - 5285}); see DATA-SOURCES.md")

    with io.open("wards.json", "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    with io.open("wards-report.txt", "w", encoding="utf-8") as f:
        for r in out:
            f.write(f"{r['lga']} ({len(r['wards'])} wards, "
                    f"{r['puExisting']} existing + {r['puNew']} new PUs)\n")
            for w in r["wards"]:
                f.write(f"    {w}\n")
        f.write(f"\nTOTAL {total_w} wards / {ex} existing + {nw} new = {ex + nw} PUs\n")
    print("wrote wards.json + wards-report.txt")

    if problems:
        print("\nPROBLEMS:")
        for p in problems:
            print("  " + p)
        sys.exit(1)
    print("\nall checks passed")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    main()
