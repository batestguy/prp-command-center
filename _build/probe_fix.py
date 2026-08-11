"""Throwaway: two loose ends from the scrape.
  1. Bogoro yields a duplicate ward name -> one heading is mis-attributed.
  2. Jama'are's page declares "3 Wards" while showing 10 tables.
Dump the raw paragraph sequence for both so the truth is visible."""
import io
import re
import requests
from bs4 import BeautifulSoup

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}

out = io.open("probe_fix.txt", "w", encoding="utf-8")
for slug in ("bogoro", "jamaare"):
    r = requests.get(f"https://www.medianigeria.com/{slug}-l-g-a-polling-units-wards/",
                     headers=UA, timeout=45)
    soup = BeautifulSoup(r.text, "lxml")
    body = soup.select_one("article") or soup.body
    out.write(f"\n===== {slug} =====\n")
    # linear walk: every paragraph-ish node and every table, in document order
    for el in body.find_all(["p", "b", "strong", "table"]):
        if el.name == "table":
            rows = [tr for tr in el.select("tr") if tr.select("td")]
            out.write(f"   [TABLE {len(rows)} rows]\n")
        else:
            txt = el.get_text(" ", strip=True)
            if txt and len(txt) < 120:
                out.write(f"   <{el.name}> {txt!r}\n")
    out.write("\n  --- 'Wards' mentions ---\n")
    for m in re.finditer(r".{60}Wards?.{40}", body.get_text(" ", strip=True), re.I):
        out.write("   ..." + m.group(0).replace("\n", " ") + "...\n")
out.close()
print(io.open("probe_fix.txt", encoding="utf-8").read()[:7000])
