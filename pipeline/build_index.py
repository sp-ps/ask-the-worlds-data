#!/usr/bin/env python3
"""Rebuild site/data/index.json: the list of Our World in Data charts.

    python3 pipeline/build_index.py

The index holds titles only. Every figure is fetched live by the site. Run this
now and then to pick up new charts. Needs only Python and curl.
"""
import html, json, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlencode

DATA = Path(__file__).resolve().parent.parent / "site" / "data"
SITE = "https://ourworldindata.org"
LIMIT = 40  # seconds spent looking up titles; run again to fill in more
TOPICS = {
    "Health": "health|disease deaths|life expectancy|vaccination|mental health|cancer|smoking",
    "Climate & energy": "co2 emissions|electricity|renewable energy|fossil fuels|temperature|greenhouse gas",
    "Economy & work": "gdp|poverty|inequality|unemployment|trade|working hours|wages|tourism",
    "People": "population|fertility|migration|urbanization|age structure|marriage",
    "Food & farming": "food|hunger|crop yields|meat|fertilizer|agricultural land",
    "Education & technology": "education|literacy|internet|artificial intelligence|research spending|mobile phones",
    "Politics & conflict": "democracy|human rights|corruption|war deaths|military|homicide|terrorism",
    "Environment": "forest|biodiversity|plastic|air pollution|water|natural disasters",
}


def get(url):
    run = subprocess.run(["curl", "-sSfL", "--retry", "2", "-m", "30", url], capture_output=True)
    if run.returncode:
        raise RuntimeError(run.stderr.decode(errors="replace").strip())
    return run.stdout.decode("utf-8")


def search(q, page=0):
    d = json.loads(get(f"{SITE}/api/search?" + urlencode({"q": q, "hitsPerPage": 100, "page": page})))
    return [r for r in d["results"] if r["type"] == "chart"]


def main():
    slugs = {s for s in re.findall(r"ourworldindata\.org/grapher/([^<?]+)<", html.unescape(get(SITE + "/sitemap.xml")))}
    if len(slugs) < 3000:
        sys.exit(f"Only {len(slugs)} charts in the sitemap; leaving the index alone.")
    old = json.loads((DATA / "index.json").read_text(encoding="utf-8"))
    known = {c[0]: c[1:] for c in old.get("charts", []) if c[0] in slugs}
    found, start, asked = {}, time.time(), 0

    def add(results):
        for r in results:
            found.setdefault(r["slug"], [r["title"], len(r.get("originalAvailableEntities") or r["availableEntities"])])

    with ThreadPoolExecutor(5) as pool:
        popular = [r["slug"] for page in pool.map(lambda p: search("", p), range(10)) for r in page]
        topics = {}
        for name, queries in TOPICS.items():
            pages = list(pool.map(search, queries.split("|")))
            for p in pages:
                add(p)
            mixed = [p[i]["slug"] for i in range(25) for p in pages if i < len(p)]
            topics[name] = list(dict.fromkeys(mixed))[:80]
        for p in pool.map(lambda p: search("", p), range(10)):
            add(p)
        for s in known:
            found.setdefault(s, known[s])
        # Search for each chart still missing; every answer brings in its neighbours too.
        left = sorted(slugs - set(found))
        while left and time.time() - start < LIMIT:
            step = max(1, len(left) // 20)
            batch = left[::step][:20]
            for p in pool.map(lambda s: search(s.replace("-", " ")), batch):
                add(p)
            asked += len(batch)
            left = sorted(slugs - set(found) - set(batch))
    missing = slugs - set(found)
    order = {s: i for i, s in enumerate(dict.fromkeys(popular))}
    charts = sorted(found, key=lambda s: (order.get(s, 9999), s))
    out = {"built": time.strftime("%Y-%m-%d"), "popular": len(order), "names": old["names"],
           "charts": [[s, *found[s]] for s in charts], "topics": topics}
    tmp = DATA / "index.tmp"
    tmp.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, DATA / "index.json")
    print(f"{len(charts)} charts indexed, {len(missing)} without a title skipped, "
          f"{asked} lookups, {time.time() - start:.0f}s, {(DATA / 'index.json').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
