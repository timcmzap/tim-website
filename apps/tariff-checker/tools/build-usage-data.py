#!/usr/bin/env python3
"""Turn DESNZ's NEED tables into the small usage files the checker loads.

NEED is metered gas and electricity use matched to real homes. This keeps the
latest year only, and writes one file per region:

    { "Mid terrace|Pre 1919|3": [gas LQ, gas median, gas UQ,
                                 elec LQ, elec median, elec UQ,   (home has gas)
                                 elec median, no gas, standard meter,
                                 elec median, no gas, Economy 7] }

"*" stands in for "any age" / "any size", for cells NEED leaves blank and for
people who are not sure.

Run once a year when DESNZ publishes a new edition (usually June):

    python3 build-usage-data.py EW.xlsx SCOTLAND.xlsx ../../../projects/tariff-checker/data

The two files are "multiple attributes" from
https://www.gov.uk/government/statistics/national-energy-efficiency-data-framework-need-consumption-data-tables-2026
"""
import json, re, sys, zipfile
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def rows(path):
    """Rows of the workbook's 'Table' sheet, as {column letter: text}."""
    z = zipfile.ZipFile(path)
    shared = ["".join(t.text or "" for t in si.iter(NS + "t"))
              for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall(NS + "si")]
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    sheets = ET.fromstring(z.read("xl/workbook.xml")).find(NS + "sheets")
    target = next(rels[s.get(REL)] for s in sheets if s.get("name") == "Table").lstrip("/")
    target = target if target.startswith("xl/") else "xl/" + target
    for r in ET.fromstring(z.read(target)).iter(NS + "row"):
        out = {}
        for c in r.findall(NS + "c"):
            v = c.find(NS + "v")
            if v is not None:
                col = re.match(r"[A-Z]+", c.get("r")).group(0)
                out[col] = shared[int(v.text)] if c.get("t") == "s" else v.text
        yield out


def num(v):
    try:
        return float(v)
    except (TypeError, ValueError):
        return None


BEDS = {"1 bedroom": "1", "2 bedrooms": "2", "3 bedrooms": "3", "4 bedrooms": "4", "5 or more": "5"}

# Scotland uses different house types and ages. Each of ours points at its nearest.
SCOT_TYPES = {"Detached": ["Detached", "Bungalow"], "Semi detached": ["Semi detached"],
              "Terraced": ["End terrace", "Mid terrace"], "Flat": ["Converted flat", "Purpose built flat"]}
SCOT_AGES = {"1871 - 1919": ["Pre 1919"], "1920 - 1945": ["1919 - 1944"], "1946 - 1954": ["1945 - 1964"],
             "1955 - 1979": ["1965 - 1982"], "1980 - 1999": ["1983 - 1992", "1993 - 1999"],
             "2000 - 2009": ["2000 - 2011"], "2010 onwards": ["2012 onwards"]}


def england_wales(path):
    year = None
    data = [r for r in rows(path) if re.fullmatch(r"\d{4}", r.get("A", ""))]
    year = max(r["A"] for r in data)
    for r in data:
        if r["A"] == year and r.get("F") in BEDS:
            yield (r["C"], r["D"], r["E"], BEDS[r["F"]], r["G"] == "Yes", r["H"], num(r["I"]),
                   [num(r.get(c)) for c in "KLM"], [num(r.get(c)) for c in "OPQ"])


def scotland(path):
    data = [r for r in rows(path) if re.fullmatch(r"\d{4}", r.get("A", ""))]
    year = max(r["A"] for r in data)
    for r in data:
        if r["A"] != year or r.get("D") not in BEDS:
            continue
        for t in SCOT_TYPES.get(r["B"], []):
            for a in SCOT_AGES.get(r["C"], []):
                yield ("Scotland", t, a, BEDS[r["D"]], r["E"] == "Yes", r["F"], num(r["G"]),
                       [num(r.get(c)) for c in "IJK"], [num(r.get(c)) for c in "MNO"])


def main(ew, scot, out):
    # region -> key -> slot -> [weight, weighted sum]
    acc = defaultdict(lambda: defaultdict(lambda: [[0.0, 0.0] for _ in range(8)]))

    def add(region, key, slot, value, weight):
        if value is not None and weight:
            cell = acc[region][key][slot]
            cell[0] += weight
            cell[1] += value * weight

    for source in (england_wales(ew), scotland(scot)):
        for region, t, age, beds, gas, meter, n, g, e in source:
            for key in (f"{t}|{age}|{beds}", f"{t}|*|{beds}", f"{t}|{age}|*", f"{t}|*|*"):
                if gas and meter == "Standard":
                    for i in range(3):
                        add(region, key, i, g[i], n)
                        add(region, key, 3 + i, e[i], n)
                elif not gas:
                    add(region, key, 6 if meter == "Standard" else 7, e[1], n)

    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    for region, keys in acc.items():
        table = {k: [round(s / w, -1) if w else None for w, s in cells] for k, cells in sorted(keys.items())}
        table = {k: [int(v) if v is not None else None for v in vs] for k, vs in table.items()}
        slug = re.sub(r"[^a-z]+", "-", region.lower()).strip("-")
        (out / f"usage-{slug}.json").write_text(json.dumps(table, separators=(",", ":")))
        print(f"{slug:28} {len(table):4} home types  {(out / f'usage-{slug}.json').stat().st_size / 1024:.1f} KB")


if __name__ == "__main__":
    main(*sys.argv[1:4])
