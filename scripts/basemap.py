"""Build the map background for Tallinn (site/basemap/*.json) from open map data.

    pip install pyarrow shapely
    python scripts/basemap.py

Only needed when the streets change enough to matter, not daily.
Coordinates are stored as whole numbers (1 = 0.00001 degrees), each one relative to
the point before it, which keeps the files small. site/js/map.js turns them back.
Data: OpenStreetMap contributors (ODbL) via Overture Maps.
"""
import json
import pathlib
import shapely
from shapely.geometry import box
from overture import layer

OUT = pathlib.Path(__file__).resolve().parent.parent / "site/basemap"
AREA = box(24.52, 59.34, 24.96, 59.52)
Q = 100000
ROADS = {"motorway": 1, "trunk": 1, "primary": 1, "secondary": 2, "tertiary": 3, "residential": 4,
         "unclassified": 4, "living_street": 4, "pedestrian": 5}
GREEN = {"park", "garden", "cemetery", "grass", "recreation_ground", "nature_reserve", "forest", "wood",
         "meadow", "village_green", "golf_course", "scrub", "allotments"}
AREAS = ["Vanalinn", "Kalamaja", "Noblessner", "Kadriorg", "Ülemiste", "Pelgulinn", "Kopli", "Pirita", "Mustamäe",
         "Nõmme", "Lasnamäe", "Haabersti", "Kristiine", "Sadama", "Tondi", "Maarjamäe", "Merivälja", "Kakumäe",
         "Õismäe", "Väike-Õismäe", "Veerenni", "Uus Maailm", "Kassisaba", "Toompea", "Lilleküla", "Torupilli",
         "Paljassaare", "Laagna", "Järve", "Rahumäe", "Kelmiküla", "Stroomi", "Rocca al Mare", "Kesklinn"]


def pack(coords):
    out, px, py = [], 0, 0
    for x, y, *_ in coords:
        x, y = round(x * Q), round(y * Q)
        if out and x == px and y == py:
            continue
        out += [x - px, y - py]
        px, py = x, y
    return out


def polygons(g):
    if g.geom_type == "Polygon":
        yield g
    elif hasattr(g, "geoms"):
        for x in g.geoms:
            yield from polygons(x)


def lines(g):
    if g.geom_type == "LineString":
        yield g
    elif hasattr(g, "geoms"):
        for x in g.geoms:
            yield from lines(x)


def clipped(rows, tolerance):
    for r in rows:
        g = shapely.from_wkb(r["geometry"])
        if not g.is_valid:
            g = shapely.make_valid(g)
        g = g.intersection(AREA)
        if not g.is_empty:
            yield r, g.simplify(tolerance)


def fill(rows, tolerance, smallest):
    parts = [p for _, g in clipped(rows, tolerance) for p in polygons(g) if p.area > smallest]
    merged = shapely.unary_union([p.buffer(0) for p in parts])
    return [[pack(p.exterior.coords)] + [pack(i.coords) for i in p.interiors if shapely.Polygon(i).area > smallest]
            for p in polygons(merged)]


def save(name, data):
    OUT.mkdir(exist_ok=True)
    path = OUT / f"{name}.json"
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), "utf-8")
    print(f"{name}.json  {path.stat().st_size // 1024} KB")


def main():
    water = [r for r in layer("base", "water", ["subtype", "class", "names", "geometry"])]
    green = [r for r in layer("base", "land_use", ["subtype", "class", "names", "geometry"]) if r["class"] in GREEN]
    green += [r for r in layer("base", "land", ["subtype", "class", "geometry"]) if r["class"] in GREEN]
    roads, rail = {}, []
    for r, g in clipped(layer("transportation", "segment", ["subtype", "class", "names", "geometry"]), 2e-5):
        for l in lines(g):
            if r["subtype"] == "rail":
                if r["class"] in ("standard_gauge", "broad_gauge", "tram", "light_rail"):
                    rail.append(pack(l.coords))
            elif r["class"] in ROADS:
                name = (r["names"] or {}).get("primary") or ""
                roads.setdefault((ROADS[r["class"]], name), []).append(l)
    out = []
    for (rank, name), ls in sorted(roads.items()):
        merged = shapely.line_merge(shapely.MultiLineString(ls)) if len(ls) > 1 else ls[0]
        out.append([rank, name, [pack(l.coords) for l in lines(merged)]])

    names = {}
    for r in layer("divisions", "division", ["names", "subtype", "class", "geometry"]):
        n, p = r["names"]["primary"], shapely.from_wkb(r["geometry"]).centroid
        if n in AREAS and AREA.contains(p):
            names.setdefault(n, [n, round(p.x, 5), round(p.y, 5)])
    print("areas without a point:", [a for a in AREAS if a not in names])

    save("tallinn", {"scale": Q, "water": fill(water, 3e-5, 2e-8), "green": fill(green, 4e-5, 1e-7),
                     "roads": out, "rail": rail, "areas": list(names.values())})
    centre = layer("buildings", "building", ["height", "geometry"], (24.69, 59.42, 24.80, 59.455), "-centre")
    save("buildings", {"scale": Q, "buildings": [
        pack(p.exterior.coords) for _, g in clipped(centre, 1.5e-5) for p in polygons(g) if p.area > 6e-9]})


if __name__ == "__main__":
    main()
