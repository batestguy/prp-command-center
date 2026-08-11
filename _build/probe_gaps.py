"""Throwaway: three ward headings came out as booth-count fragments
(Darazo[10], Alkaleri[4], Dass[1]). Dump the raw markup around those tables so
the real names are read, not guessed."""
import io
import requests
from bs4 import BeautifulSoup

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}
TARGETS = {"darazo": [9, 10], "alkaleri": [3, 4, 5], "dass": [0, 1, 2]}

out = io.open("probe_gaps.txt", "w", encoding="utf-8")
for slug, idxs in TARGETS.items():
    r = requests.get(f"https://www.medianigeria.com/{slug}-l-g-a-polling-units-wards/",
                     headers=UA, timeout=45)
    soup = BeautifulSoup(r.text, "lxml")
    body = soup.select_one("article") or soup.body
    tables = body.select("table")
    out.write(f"\n===== {slug} ({len(tables)} tables) =====\n")
    for i in idxs:
        if i >= len(tables):
            continue
        out.write(f"\n  --- around table {i} ---\n")
        node, hops = tables[i], []
        for _ in range(6):
            node = node.find_previous(["p", "b", "strong"])
            if node is None:
                break
            hops.append(node)
        for h in reversed(hops):
            out.write(f"    <{h.name}> {h.get_text(' ', strip=True)[:100]!r}\n")
            out.write(f"        raw: {str(h)[:200]!r}\n")
out.close()
