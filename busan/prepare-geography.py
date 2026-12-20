"""Build the first Busan slab meshes from an OSM extract and an SRTM HGT tile."""

import argparse
import json
import math
import zipfile
from pathlib import Path

import numpy as np
import osmium
from shapely import box, constrained_delaunay_triangles, get_parts, polygonize, union_all
from shapely.geometry import LineString, Point


# Latitude, longitude, geographic half-height (degrees).
BOXES = {
    "A": (35.281, 129.062, .015),
    "B": (35.172, 129.131, .009),
    "C": (35.188, 129.220, .009),
    "D": (35.105, 129.039, .013),
    "E": (35.150, 129.125, .013),
    "F": (35.158, 129.161, .013),
    "G": (35.099, 129.011, .008),
    "H": (35.066, 129.063, .019),
    "I": (35.098, 129.124, .011),
}
ROADS = {"motorway", "trunk", "primary", "secondary", "tertiary"}
HALF = 77
GRID = 20
SEA_Z = .10


def bounds(latitude, longitude, radius):
    dx = radius / math.cos(math.radians(latitude))
    return box(longitude - dx, latitude - radius, longitude + dx, latitude + radius)


class Ways(osmium.SimpleHandler):
    def __init__(self, region):
        super().__init__()
        self.region = region
        self.coast = []
        self.roads = []

    def way(self, way):
        highway = way.tags.get("highway", "").removesuffix("_link")
        coast = way.tags.get("natural") == "coastline"
        if not coast and highway not in ROADS:
            return
        line = LineString([(n.lon, n.lat) for n in way.nodes])
        if not self.region.intersects(line):
            return
        if coast:
            self.coast.append(line)
        elif way.tags.get("tunnel", "no") == "no":
            self.roads.append((highway, way.tags.get("bridge", "no") != "no", line))


def elevation(path):
    with zipfile.ZipFile(path) as archive:
        grid = np.frombuffer(archive.read("N35E129.hgt"), dtype=">i2")
    size = math.isqrt(grid.size)
    if size not in (1201, 3601) or size ** 2 != grid.size:
        raise ValueError("Invalid N35E129 HGT tile dimensions")
    return grid.reshape(size, size)


def land_water(area, coastline):
    lines = [line for line in coastline if area.intersects(line)]
    if not lines:
        return area, area.difference(area)
    faces = get_parts(polygonize(get_parts(union_all([area.boundary, *[
        line.intersection(area) for line in lines
    ]]))))
    labels = {}
    for line in lines:
        for a, b in zip(line.coords, list(line.coords)[1:]):
            dx, dy = b[0] - a[0], b[1] - a[1]
            length = math.hypot(dx, dy)
            if not length:
                continue
            x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            offset = min(1e-6, length / 20)
            for side in (-1, 1):
                # OSM coastline ways have land on their left.
                p = Point(x - dy * side * offset / length, y + dx * side * offset / length)
                for i, face in enumerate(faces):
                    if face.contains(p):
                        labels.setdefault(i, set()).add(side)
    if len(labels) != len(faces) or any(len(sides) != 1 for sides in labels.values()):
        raise ValueError(f"Unclassified or contradictory coastline inside {area.bounds}")
    return tuple(union_all([face for i, face in enumerate(faces) if labels[i] == {side}])
                 for side in (1, -1))


def slab(area, ways, hgt):
    left, bottom, right, top = area.bounds
    dx, dy = (right - left) / GRID, (top - bottom) / GRID
    samples = hgt.shape[0] - 1
    land, water = land_water(area, ways.coast)
    coast = land.boundary.intersection(water.boundary) if not water.is_empty else None

    def vertex(lon, lat, wet=False, lift=0):
        if wet or (coast is not None and coast.distance(Point(lon, lat)) < 1e-8):
            z = SEA_Z
        else:
            x, y = (lon - 129) * samples, (36 - lat) * samples
            ix, iy = int(x), int(y)
            q = hgt[iy:iy + 2, ix:ix + 2].astype(float)
            if q.shape != (2, 2) or np.any(q == -32768):
                raise ValueError(f"No SRTM sample for {lat}, {lon}")
            z = max(SEA_Z, (154 / ((top - bottom) * 111_200)) *
                    ((1 - (y - iy)) * ((1 - (x - ix)) * q[0, 0] + (x - ix) * q[0, 1]) +
                     (y - iy) * ((1 - (x - ix)) * q[1, 0] + (x - ix) * q[1, 1])))
        return [round(2 * HALF * (lon - left) / (right - left) - HALF, 3),
                round(HALF - 2 * HALF * (lat - bottom) / (top - bottom), 3), round(z + lift, 3)]

    def triangles(shape, wet):
        for poly in get_parts(shape):
            if poly.geom_type == "Polygon" and poly.area:
                for tri in get_parts(constrained_delaunay_triangles(poly)):
                    yield [vertex(*p, wet=wet) for p in list(tri.exterior.coords)[:-1]]

    land_triangles = []
    for x in range(GRID):
        for y in range(GRID):
            cell = box(left + x * dx, bottom + y * dy, left + (x + 1) * dx, bottom + (y + 1) * dy)
            land_triangles.extend(triangles(land.intersection(cell), False))
    roads = []
    for kind, bridge, line in ways.roads:
        if not line.intersects(area):
            continue
        clipped = line.intersection(area if bridge else land)
        for part in get_parts(clipped):
            if part.geom_type == "LineString" and part.length:
                path = part.segmentize(min(dx, dy) / 2)
                roads.append([kind, bridge, [vertex(*p, lift=1.65 if bridge else .16) for p in path.coords]])
    return {"bounds": [left, bottom, right, top], "land": land_triangles,
            "sea": list(triangles(water, True)), "roads": roads}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("osm", type=Path)
    parser.add_argument("srtm", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    areas = {key: bounds(*parameters) for key, parameters in BOXES.items()}
    ways = Ways(union_all(list(areas.values())))
    ways.apply_file(args.osm, locations=True)
    hgt = elevation(args.srtm)
    data = {key: slab(area, ways, hgt) for key, area in areas.items()}
    args.output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf8")
    for key, scene in data.items():
        print(f"{key}: {len(scene['land'])} land triangles, {len(scene['sea'])} sea triangles, "
              f"{len(scene['roads'])} road segments")


if __name__ == "__main__":
    main()
