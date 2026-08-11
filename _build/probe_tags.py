"""Throwaway: find which tags carry the ward name / booth count, and settle the
text encoding (the first probe rendered apostrophes as U+FFFD)."""
import requests
from bs4 import BeautifulSoup

URL = "https://www.medianigeria.com/toro-l-g-a-polling-units-wards/"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}

r = requests.get(URL, headers=UA, timeout=30)
print("declared:", r.encoding, "| apparent:", r.apparent_encoding)
print("content-type:", r.headers.get("content-type"))
i = r.content.find(b"Jama")
print("raw bytes around 'Jama':", r.content[i:i+24])

r.encoding = r.apparent_encoding
soup = BeautifulSoup(r.text, "lxml")

# what element sits immediately before each table?
for t in soup.select("table")[:3]:
    prev = t.find_previous(string=lambda s: "Ward" in s or "Booth" in s)
    print("\ntable prev-string:", repr(prev))
    print("  parent tag:", prev.parent.name, prev.parent.get("class"))

print("\nall strings containing 'Ward':")
for s in soup.find_all(string=lambda s: s and "Ward" in s):
    txt = s.strip()
    if txt:
        print(f"  <{s.parent.name} class={s.parent.get('class')}> {txt!r}")
