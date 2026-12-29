#!/usr/bin/env python3
"""Refresh the health and society indicators from Our World in Data.

    python3 pipeline/build.py            download, check, and update site/data
    python3 pipeline/build.py --cached   same, reusing the last download
    python3 pipeline/build.py --dry-run  check only, change nothing

An indicator that fails any check keeps its existing data, and the script
exits with status 1. Needs only the Python standard library and curl.
"""
import argparse, collections, csv, io, json, os, re, statistics, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA = ROOT.parent / "site" / "data"
CACHE = ROOT / "cache"
FIRST_YEAR = 1750
AREAS = {"OWID_WRL": "WRL", "OWID_AFR": "AFRX", "OWID_ASI": "ASIX", "OWID_EUR": "EURX",
         "OWID_NAM": "NAMX", "OWID_SAM": "SAMX", "OWID_OCE": "OCEX", "OWID_EU27": "EUUX",
         "OWID_HIC": "HICX", "OWID_UMC": "UMCX", "OWID_LMC": "LMCX", "OWID_LIC": "LICX",
         "OWID_KOS": "XKX"}


class Bad(Exception):
    pass


def is_country(code):
    return len(code) == 3 and code != "WRL"


def fetch(slug, ext, cached):
    path = CACHE / f"{slug}.{ext}"
    if cached and path.exists():
        return path.read_text(encoding="utf-8")
    query = "useColumnShortNames=true" + ("&csvType=full" if ext == "csv" else "")
    url = f"https://ourworldindata.org/grapher/{slug}.{ext}?{query}"
    run = subprocess.run(["curl", "-sSfL", "--retry", "2", "-m", "60", url], capture_output=True)
    if run.returncode:
        raise Bad("download failed: " + run.stderr.decode(errors="replace").strip())
    CACHE.mkdir(exist_ok=True)
    path.write_bytes(run.stdout)
    return run.stdout.decode("utf-8")


def sig4(v):
    v = float(f"{v:.4g}")
    return int(v) if v == int(v) else v


def parse(text, spec, names):
    reader = csv.DictReader(io.StringIO(text))
    if spec["col"] not in (reader.fieldnames or []):
        raise Bad(f"column {spec['col']} is missing; found {reader.fieldnames}")
    points = collections.defaultdict(dict)
    for row in reader:
        code, raw = AREAS.get(row["code"], row["code"]), row[spec["col"]]
        year = int(row["year"])
        if raw and code in names and year >= FIRST_YEAR:
            points[code][year] = float(raw) * spec.get("scale", 1)
    return points


def pack(points):
    """{code: [first year, value, value, ...]} with None for missing years."""
    return {c: [min(p)] + [sig4(p[y]) if y in p else None for y in range(min(p), max(p) + 1)]
            for c, p in sorted(points.items())}


def unpack(series):
    return {c: {s[0] + i: v for i, v in enumerate(s[1:]) if v is not None} for c, s in series.items()}


def check(spec, points, column, old_points, old):
    if (column.get("unit") or "") != spec["unit"]:
        raise Bad(f"unit changed from {spec['unit']!r} to {column.get('unit')!r}")
    values = [v for p in points.values() for v in p.values()]
    lo, hi = spec["range"]
    if not values or min(values) < lo or max(values) > hi:
        raise Bad(f"values outside {lo} to {hi}")
    n, n_old = (sum(map(is_country, p)) for p in (points, old_points))
    if n < 0.9 * n_old:
        raise Bad(f"only {n} countries, was {n_old}")
    last = max(y for p in points.values() for y in p)
    if last < old["b"]:
        raise Bad(f"ends in {last}, existing data ends in {old['b']}")
    ratios = [p[y] / old_points[c][y] for c, p in points.items() for y in p
              if old_points.get(c, {}).get(y)]
    if len(ratios) < 50 or not 0.6 < statistics.median(ratios) < 1.6:
        raise Bad("values do not line up with the existing data")


def best_year(points, lookback):
    """Latest year in which most countries have a value."""
    count = collections.Counter(y for c, p in points.items() if is_country(c) for y in p)
    last = max(count)
    if lookback:
        return last
    peak = max(count[y] for y in range(last - 10, last + 1))
    return max(y for y in count if count[y] >= 0.85 * peak)


def write(path, value):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    os.replace(tmp, path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cached", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    specs = json.loads((ROOT / "metrics.json").read_text())
    index = json.loads((DATA / "index.json").read_text(encoding="utf-8"))
    entries = {m["id"]: m for m in index["metrics"]}
    packs = {p: json.loads((DATA / f"pack{p}.json").read_text(encoding="utf-8"))
             for p in {entries[s["id"]]["p"] for s in specs}}

    with ThreadPoolExecutor(6) as pool:
        jobs = {(s["id"], ext): pool.submit(fetch, s["slug"], ext, args.cached)
                for s in specs for ext in ("csv", "metadata.json")}

    failed = 0
    for spec in specs:
        m = entries[spec["id"]]
        try:
            text = jobs[spec["id"], "csv"].result()
            column = json.loads(jobs[spec["id"], "metadata.json"].result())["columns"][spec["col"]]
            points = parse(text, spec, index["names"])
            check(spec, points, column, unpack(packs[m["p"]][m["id"]]), m)
        except (Bad, KeyError, ValueError) as e:
            failed += 1
            print(f"KEPT OLD  {spec['id']}: {e!r}")
            continue
        years = [y for p in points.values() for y in p]
        before = m["b"]
        m.update(a=min(years), b=max(years), y=best_year(points, spec.get("lookback")),
                 n=sum(map(is_country, points)),
                 src=re.split(r"\s+[–-]\s+(?:with|processed)", column["citationShort"])[0])
        m.pop("old", None)
        if "show_unit" in spec:
            m["u"] = spec["show_unit"]
        if "lookback" in spec:
            m["k"] = spec["lookback"]
        packs[m["p"]][m["id"]] = pack(points)
        print(f"ok        {spec['id']}: {m['a']}-{m['b']} (was to {before}), shows {m['y']}, {m['n']} countries")

    if not args.dry_run:
        for p, d in packs.items():
            write(DATA / f"pack{p}.json", d)
        write(DATA / "index.json", index)
    print(f"{len(specs) - failed} of {len(specs)} indicators current" + (" (nothing written)" if args.dry_run else ""))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
