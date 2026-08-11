"""Throwaway: why did the <b>/<strong> ward-heading parse find 0 wards on Bogoro
and miss 2 on Tafawa Balewa? Look at what actually precedes each table."""
import io
import requests
from bs4 import BeautifulSoup

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}

out = io.open("probe_bogoro.txt", "w", encoding="utf-8")
for slug in ("bogoro", "tafawa-balewa", "jamaare", "giade"):
    r = requests.get(f"https://www.medianigeria.com/{slug}-l-g-a-polling-units-wards/",
                     headers=UA, timeout=45)
    soup = BeautifulSoup(r.text, "lxml")
    body = soup.select_one("article") or soup.body
    out.write(f"\n===== {slug}: {len(body.select('table'))} tables =====\n")
    for ti, t in enumerate(body.select("table")):
        # walk back over previous elements and show the raw markup we land on
        prev, hops = t, []
        for _ in range(6):
            prev = prev.find_previous(["p", "b", "strong", "h1", "h2", "h3", "h4", "div", "span"])
            if prev is None:
                break
            txt = prev.get_text(" ", strip=True)
            if txt:
                hops.append(f"<{prev.name}> {txt[:90]!r}")
        out.write(f"\n  table {ti}:\n")
        for h in hops:
            out.write("      " + h + "\n")
out.close()
print(open("probe_bogoro.txt", encoding="utf-8").read()[:6000])
