"""Give events a place on the map, once per address.

    pip install pyarrow
    python scripts/geocode.py            # look up addresses that are new in events.json
    python scripts/geocode.py --redo     # forget the cache and look everything up again

Reads site/events.json (never changes it) and writes site/venues.json, which the app reads.
Addresses already in venues.json are not looked up again, including ones that failed.
To correct one by hand, add "address or venue as written": "right address" to
scripts/venue-fixes.json and run with --redo.

Address points: Estonian address data via Overture Maps. Nothing is sent anywhere:
the open address file for Tallinn is downloaded once and searched locally.
"""
import collections
import json
import math
import pathlib
import re
import sys
import unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
VENUES = ROOT / "site/venues.json"
SUFFIX = r"\b(tänav|tanav|street|tn|t|maantee|mnt|puiestee|pst|väljak|valjak|plats)\b\.?"
KIND = {"maantee": "mnt", "mnt": "mnt", "puiestee": "pst", "pst": "pst", "väljak": "plats",
        "valjak": "plats", "plats": "plats"}
# Venue names that mean "several places": any coordinates the source gives are ignored.
VARIOUS = ["Different places"]
VAGUE = {"tallinn", "tallinna", "differentplaces", "tallinnaeriasukohad", "hooajapilet", "online", ""}


def plain(s):
    s = unicodedata.normalize("NFD", s)
    return re.sub(r"[^a-z0-9/]", "", "".join(c for c in s if not unicodedata.combining(c)).lower())


def street_key(s):
    s = s.lower()
    kinds = [KIND[w] for w in re.findall(r"\w+", s) if w in KIND]
    return plain(re.sub(SUFFIX, " ", s)) + (":" + kinds[-1] if kinds else "")


def split_address(s):
    """'Telliskivi tänav 60a/9' -> ('Telliskivi tänav', '60a/9')."""
    s = re.sub(r"(?<=[a-zõäöü.])(\d)", r" \1", re.sub(r"\s+", " ", s.strip(" .,")), flags=re.I)
    m = re.match(r"^(\D{3,}?)[\s,]+(\d+ ?[a-zA-Z]?(?![a-zA-Z])(?:/\d+\w*)*)", s)
    if m:
        return m[1], m[2].replace(" ", "").lower()
    m = re.match(r"^(\d+[a-zA-Z]?)\s+(\D{4,})$", s)
    return (m[2], m[1].lower()) if m else None


def build_index():
    from overture import layer
    exact, loose = {}, collections.defaultdict(dict)
    for a in layer("addresses", "address", ["street", "number", "postcode", "address_levels", "bbox"]):
        if not a["street"] or not a["number"]:
            continue
        if not any(l["value"] == "Tallinn" for l in a["address_levels"] or []):
            continue  # neighbouring parishes reuse the same street names
        at = (round(a["bbox"]["ymin"], 5), round(a["bbox"]["xmin"], 5))
        key, no = street_key(a["street"]), a["number"].lower().replace(" ", "")
        for n in {no, *no.split("/")[:1]}:
            exact.setdefault((key, n), at)
            bare = key.split(":")[0]
            loose[(bare, n)].setdefault(key, at)
            # "E. Vilde tee" and "Koidula" also find "Eduard Vilde tee" and "Lydia Koidula"
            words = re.sub(SUFFIX, " ", a["street"].lower()).split()
            loose[("~" + plain("".join(words[1:] or words)), n)].setdefault(key, at)

    # Named places fill gaps in the address file. Only confident entries are used.
    names = {}
    for p in layer("places", "place", ["names", "bbox", "addresses", "confidence"]):
        if (p["confidence"] or 0) < 0.9:
            continue
        at = (round(p["bbox"]["ymin"], 5), round(p["bbox"]["xmin"], 5))
        names.setdefault(plain(p["names"]["primary"] or ""), []).append(at)
        for a in p["addresses"] or []:
            got = split_address(a["freeform"] or "")
            if got and (a["locality"] or "Tallinn") == "Tallinn":
                key = street_key(got[0])
                if not loose.get((key.split(":")[0], got[1])):
                    exact.setdefault((key, got[1]), at)
    # a chain with several branches is no use as a location
    names = {k: v[0] for k, v in names.items() if k not in VAGUE and all(metres(v[0], x) < 250 for x in v)}
    return exact, loose, names


def find_address(text, index):
    exact, loose, _ = index
    parts = [p for p in re.split(r",", text) if p.strip()]
    tries = parts + [" ".join(parts[:2])]
    for part in tries:
        got = split_address(part)
        if not got or plain(got[0]) in VAGUE or re.fullmatch(r"1\d{4}", got[1]):
            continue
        street, no = got
        key = street_key(street)
        for n in dict.fromkeys([no, no.split("/")[0], re.sub(r"[a-z]$", "", no.split("/")[0])]):
            if (key, n) in exact:
                return exact[(key, n)]
            words = re.sub(SUFFIX, " ", re.sub(r"\b\w\.", " ", street.lower())).split()
            for k in (key.split(":")[0], "~" + plain("".join(words))):
                hits = loose.get((k, n), {})
                if len(hits) == 1:  # only when one street in Tallinn fits
                    return next(iter(hits.values()))
    return None


def metres(a, b):
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * math.cos(math.radians(59.43)))


def main():
    events = json.loads((ROOT / "site/events.json").read_text("utf-8"))["events"]
    fixes = json.loads((ROOT / "scripts/venue-fixes.json").read_text("utf-8"))
    cache = {"address": {}, "venue": {}}
    if VENUES.exists() and "--redo" not in sys.argv:
        old = json.loads(VENUES.read_text("utf-8"))
        cache = {"address": old["address"], "venue": old["venue"]}

    # Places the sources already gave coordinates for: reused for events that lack them.
    known, spots = {}, collections.defaultdict(list)
    for e in events:
        if e.get("lat") and e.get("v") and plain(e["v"]) not in VAGUE:
            known.setdefault(plain(e["v"]), (e["lat"], e["lng"]))
            spots[plain(e["v"])].append((e["lat"], e["lng"]))
    # A "venue" seen in places far apart is a general label, not one spot.
    known = {k: v for k, v in known.items() if all(metres(v, x) < 250 for x in spots[k])}

    index = None
    new = 0

    def lookup(text):
        nonlocal index
        if index is None:
            index = build_index()
        text = fixes.get(text, text)
        return find_address(text, index) or index[2].get(plain(text.split("|")[0]))

    # Events with an address first, so their venues can place the ones without.
    for e in sorted(events, key=lambda e: not e.get("addr")):
        if e.get("lat"):
            continue
        addr, venue = (e.get("addr") or "").strip(), (e.get("v") or "").strip()
        if addr and addr not in cache["address"]:
            cache["address"][addr] = lookup(addr)
            new += 1
        if addr and cache["address"][addr] and venue and plain(venue) not in VAGUE:
            known.setdefault(plain(venue), cache["address"][addr])
        if (addr and cache["address"][addr]) or not venue or venue in cache["venue"]:
            continue
        cache["venue"][venue] = known.get(plain(venue)) or lookup(venue)
        new += 1

    if "--check" in sys.argv:  # how far off is the lookup where the truth is known?
        off = sorted((round(metres((e["lat"], e["lng"]), at)), e["addr"], e.get("v")) for e in events
                     if e.get("lat") and e.get("addr") and (at := lookup(e["addr"])))
        print("checked", len(off), "median", off[len(off) // 2][0], "m, 95%:", off[int(len(off) * .95)][0], "m; worst:", *off[-12:], sep="\n  ")

    VENUES.write_text(json.dumps({
        "about": "Coordinates [lat, lng] for addresses and venues in events.json, written by scripts/geocode.py. null = not found.",
        "various": VARIOUS,
        "source": "Overture Maps addresses (Estonian address data)",
        **{k: dict(sorted(v.items())) for k, v in cache.items()},
    }, ensure_ascii=False, indent=0) + "\n", "utf-8")

    def place(e):
        if (e.get("v") or "").strip() in VARIOUS:
            return None
        return e.get("lat") or cache["address"].get((e.get("addr") or "").strip()) or cache["venue"].get((e.get("v") or "").strip())
    missing = [e for e in events if not place(e)]
    print(f"{new} new lookups. {len(events) - len(missing)} of {len(events)} events have a place on the map.")
    for (v, a), n in collections.Counter((e.get("v"), e.get("addr")) for e in missing).most_common():
        print(f"  not placed: {n} x {v} | {a}")


if __name__ == "__main__":
    main()
