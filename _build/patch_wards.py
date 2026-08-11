"""Throwaway: widen LGA_DEF in the app from [name, wardCount] to
[name, [wardNames...], puCount], using the scraped wards.json.

Rewrites the block in place with before/after assertions, the same way
patch_data.py handles the geometry block.
"""
import io
import json
import re

HTML = r"D:\ShehuBubaApp\prp-command-center.html"

with io.open("wards.json", encoding="utf-8") as f:
    data = json.load(f)
with io.open(HTML, encoding="utf-8") as f:
    src = f.read()

by_lga = {r["lga"]: r for r in data}

# Preserve the app's existing order — it drives lga.i, agent ids and the sidebar,
# and it runs roughly north to south.
order = re.search(r"const LGA_DEF = \[(.*?)\n\];", src, re.S)
assert order, "LGA_DEF block not found"
names = re.findall(r'\["((?:[^"\\]|\\.)*)",', order.group(1))
names = [n.replace("\\'", "'") for n in names]
assert len(names) == 20, f"expected 20 names in LGA_DEF, found {len(names)}"
assert set(names) == set(by_lga), f"mismatch: {set(names) ^ set(by_lga)}"


def js(s):
    return "'" + s.replace("\\", "\\\\").replace("'", "\\'") + "'"


lines = ["const LGA_DEF = ["]
total_w = total_pu = 0
for n in names:
    rec = by_lga[n]
    total_w += len(rec["wards"])
    total_pu += rec["pu"]
    wards = ", ".join(js(w) for w in rec["wards"])
    lines.append(f"  [{js(n)}, [{wards}], {rec['pu']}],")
lines[-1] = lines[-1].rstrip(",")
lines.append("];")
block = "\n".join(lines)

assert total_w == 212, total_w
print(f"emitting {total_w} wards / {total_pu} polling units across {len(names)} LGAs")

new = src[:order.start()] + block + src[order.end():]
assert new.count("const LGA_DEF = [") == 1
assert "Wahu" in new and "Baraza" in new and "Bogoro D" in new
assert len(new) > len(src)

with io.open(HTML, "w", encoding="utf-8") as f:
    f.write(new)
print(f"LGA_DEF patched: {len(src)} -> {len(new)} bytes")
