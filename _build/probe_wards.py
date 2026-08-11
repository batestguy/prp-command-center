"""Throwaway: probe medianigeria.com for the Bauchi per-LGA ward pages.

Step 1 of the ward scrape — just find out what the index page looks like and
whether the per-LGA URLs follow the pattern the plan assumed. Prints, changes
nothing.
"""
import io
import re
import sys

import requests
from bs4 import BeautifulSoup

INDEX = "https://www.medianigeria.com/bauchi-state-polling-units-wards/"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                    "(KHTML, like Gecko) Chrome/120.0 Safari/537.36"}

r = requests.get(INDEX, headers=UA, timeout=30)
print("index:", r.status_code, len(r.text), "bytes")
r.raise_for_status()

soup = BeautifulSoup(r.text, "lxml")
links = []
for a in soup.select("a[href]"):
    href = a["href"]
    if "polling-units-wards" in href and "bauchi-state" not in href:
        links.append((a.get_text(" ", strip=True), href))

seen, uniq = set(), []
for text, href in links:
    if href in seen:
        continue
    seen.add(href)
    uniq.append((text, href))

print(f"\n{len(uniq)} candidate LGA links:")
for text, href in uniq:
    print(f"  {text!r:36} {href}")

with io.open("index.html.txt", "w", encoding="utf-8") as f:
    f.write(r.text)
print("\nsaved index.html.txt")
