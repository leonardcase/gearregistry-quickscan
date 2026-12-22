"""Summarize benchmark outcomes; never treat an unknown truth as success."""
import json
from pathlib import Path
from statistics import median

def norm(s):
    return "".join((s or "").upper().split())

def match(items, truth):
    return bool(truth) and any(norm(truth) in norm(i["text"]) for i in items)

def path(name):
    p = Path(name)
    return p if p.exists() else Path("results") / name

rows = [json.loads(l) for l in path("native-results.jsonl").read_text().splitlines()]
auto = json.loads(path("auto-rescan-results.json").read_text())
fender = json.loads(path("fender-results.json").read_text())
for label, include in [
    ("Clear transcriptions (excludes uncertain Yamaha 0/O)", lambda x: x["truth"] and x["id"] != 14),
    ("All provisional transcriptions", lambda x: x["truth"]),
]:
    print("\n" + label)
    print("ratio | whole | manual | either | automatic crop reread | median whole ms")
    for ratio in [1.4, 1.8]:
        group = [x for x in rows if x["ratio"] == ratio and include(x)]
        ag = [x for x in auto if x["ratio"] == ratio and x["mode"] == "rotation" and include(x)]
        full = sum(match(x["full"],x["truth"]) for x in group)
        crop = sum(match(x["crop"],x["truth"]) for x in group)
        either = sum(match(x["full"],x["truth"]) or match(x["crop"],x["truth"]) for x in group)
        rescan = sum(match(x.get("rescan",[]),x["truth"]) for x in ag)
        print(f"{ratio:.1f} | {full}/{len(group)} | {crop}/{len(group)} | {either}/{len(group)} | {rescan}/{len(ag)} | {median(x['fullms'] for x in group):.1f}")
print("\nFender B-032343 orientation case:")
for r in fender:
    if "032343" in r["selected"]:
        print("ratio",r["ratio"],"base",repr(r["base"]),"selected",repr(r["selected"]),"score",round(r["selected_score"],3),"flipped",r["flipped"])
