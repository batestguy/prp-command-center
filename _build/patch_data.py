"""Throwaway: replace the embedded geometry data block in the app with the
current contents of geometry.js.txt."""
import io

HTML = r"D:\ShehuBubaApp\prp-command-center.html"

with io.open(HTML, encoding="utf-8") as f:
    src = f.read()
with io.open("geometry.js.txt", encoding="utf-8") as f:
    data = f.read().rstrip("\n")

assert "const LGA_RINGS = {" in data, "generator output is stale — re-run gen_geometry.py"

start = src.index("const LGA_GEO = [") if "const LGA_GEO = [" in src \
    else src.index("/* Encoded boundary rings")
marker = "const STATE_RING = '"
si = src.index(marker)
end = src.index("\n", src.index(";", si + len(marker))) + 1

new = src[:start] + data + "\n" + src[end:]
assert "LGA_GEO" not in new, "old LGA_GEO reference survived"
assert new.count("const LGA_RINGS = {") == 1
assert new.count("const STATE_RING = '") == 1

with io.open(HTML, "w", encoding="utf-8") as f:
    f.write(new)
print(f"patched data block: {len(src)} -> {len(new)} bytes")
