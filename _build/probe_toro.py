"""Throwaway: dump the structure of one LGA page so the parser can be written
against what is actually there. Toro is the right probe because its 11 wards
were verified independently, so it doubles as ground truth.
"""
import requests
from bs4 import BeautifulSoup

URL = "https://www.medianigeria.com/toro-l-g-a-polling-units-wards/"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}

r = requests.get(URL, headers=UA, timeout=30)
r.raise_for_status()
soup = BeautifulSoup(r.text, "lxml")

print("tables:", len(soup.select("table")))
print("h2:", [h.get_text(" ", strip=True) for h in soup.select("h2")][:20])
print("h3:", [h.get_text(" ", strip=True) for h in soup.select("h3")][:20])

for ti, t in enumerate(soup.select("table")[:3]):
    rows = t.select("tr")
    print(f"\n--- table {ti}: {len(rows)} rows ---")
    for tr in rows[:14]:
        cells = [c.get_text(" ", strip=True) for c in tr.select("th,td")]
        print("   ", cells)

art = soup.select_one("article") or soup.select_one(".entry-content") or soup.body
text = art.get_text("\n", strip=True)
print("\n--- first 2500 chars of article text ---")
print(text[:2500])
