"""Throwaway: splice the generated §2 into prp-command-center.html."""
import io
import os

HTML = r"D:\ShehuBubaApp\prp-command-center.html"
BANNER = "/* ============================================================"

with io.open(HTML, encoding="utf-8") as f:
    src = f.read()
with io.open("section2.js", encoding="utf-8") as f:
    sec2 = f.read().rstrip("\n")
with io.open("geometry.js.txt", encoding="utf-8") as f:
    data = f.read().rstrip("\n")

assert "/*__GEOMETRY_DATA__*/" in sec2
sec2 = sec2.replace("/*__GEOMETRY_DATA__*/", data)

# locate the §2 block: from its banner up to (not including) the §3 banner
i2 = src.index("   2. GEOGRAPHY")
start = src.rindex(BANNER, 0, i2)
i3 = src.index("   3. MOCK DATA")
end = src.rindex(BANNER, 0, i3)

old = src[start:end]
new = src[:start] + sec2 + "\n\n" + src[end:]

for gone in ("clipHalf", "OUTLINE_LL", "SITES", "const LON ="):
    assert gone in old, f"{gone} was not in the replaced block"
    assert gone not in new, f"{gone} survived outside §2 — check before deleting"

with io.open(HTML, "w", encoding="utf-8") as f:
    f.write(new)

print(f"replaced {old.count(chr(10))+1} lines with {sec2.count(chr(10))+1}")
print(f"file: {len(src)} -> {len(new)} bytes ({os.path.getsize(HTML)} on disk)")
