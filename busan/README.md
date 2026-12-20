# 부산 · Busan in miniature

[Watch the 52-second MP4](busan-in-miniature.mp4) · [Labeled wide shot](comparisons/labeled-wide.png) · [Photo credits and measurements](references/SOURCES.md)

Gwangalli assembles first. The other eight slabs fill in around it as roads, landmarks and local detail appear. Hard cuts then tour every district before returning to the complete map. The exported H.264/AAC video is 1920 × 1080, 30 fps and 1,560 frames. It reuses the Seoul score.

| Box | District | Landmarks | Photo/model |
|---|---|---|---|
| A | 금정산 · Geumjeongsan | 고당봉, 범어사 · Godang-bong summit, Beomeosa | [A](comparisons/photo-model-A.png) |
| B | 센텀시티 · Centum City | 영화의전당, 벡스코 · Busan Cinema Center, BEXCO | [B](comparisons/photo-model-B.png) |
| C | 기장 해안 · Gijang coast | 해동용궁사 · Haedong Yonggungsa | [C](comparisons/photo-model-C.png) |
| D | 부산역·원도심 · Busan Station and old port | 부산역, 부산타워, 자갈치시장 · Busan Station, Busan Tower, Jagalchi Market | [D](comparisons/photo-model-D.png) |
| E | 광안리 · Gwangalli | 광안리해수욕장, 광안대교 · Gwangalli Beach, Gwangan Bridge | [E](comparisons/photo-model-E.png) |
| F | 해운대 · Haeundae | 해운대해수욕장, 엘시티 · Haeundae Beach, LCT | [F](comparisons/photo-model-F.png) |
| G | 감천 · Gamcheon | 감천문화마을 · Gamcheon Culture Village | [G](comparisons/photo-model-G.png) |
| H | 영도 · Yeongdo | 흰여울문화마을, 태종대 · Huinnyeoul Culture Village, Taejongdae | [H](comparisons/photo-model-H.png) |
| I | 용호동 해안 · Yongho-dong coast | 오륙도 스카이워크, 오륙도 · Oryukdo Skywalk and islets | [I](comparisons/photo-model-I.png) |

The detached miniatures depict 을숙도 (Eulsukdo), 다대포 (Dadaepo), 송도해상케이블카 (Songdo Marine Cable Car) and 이기대 (Igidae). They are stylized separate scenes, not additional survey crops. Korean labels are for review and do not appear in the episode.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## Geography and motion

Up-right is north. The nine crops are clipped from OSM coastline and arterial roads and follow NASA/USGS SRTM land elevations. Each crop fits the same slab, so scales and inter-district distances differ. Nearby landmark bases may move to fit on dry ground; at Taejongdae the lighthouse represents the headland rather than its exact site east of the crop. Local blocks and roof clusters are illustrative infill rather than a building-by-building survey. Mountain trails, cliffs, beach facilities and bridges are simplified. Open water remains open, with one common sea level and slab-bounded coastline throughout.

All districts, actors and terrain use the shared WebGL depth buffer. People, cars, buses and boats use nominal real-world sizes converted into each crop's scale. Road traffic includes buses and cars on the modeled Gwangan deck; the harbor has fishing boats and ferries, and Haeundae has sailing yachts. Boats travel continuous oval routes and turn in the water without respawning; the routes illustrate local activity and do not simulate shipping schedules or traffic signals.

## Play, check and render

From the repository root:

```sh
python3 -m http.server 8000
node busan/render.mjs
```

Open [localhost:8000/busan/](http://localhost:8000/busan/) to play the MP4, or [add `?live`](http://localhost:8000/busan/?live) to preview the WebGL scene while editing it. The renderer needs Node.js 22+, Chrome or Chromium with WebGL 2, and FFmpeg with libx264. Before writing the MP4 it checks out-of-order assembly seeking, land/sea partitioning and slab bounds, terrain underneath building footprints, perimeter spacing, actor scale and positions on every frame, boat hull clearance and turn continuity, landmark visibility, depth occlusion, and adjacent-frame visible boat pixels.

The checked-in `geography.json` is sufficient for the live preview and rendering. To refresh the mesh data, install `numpy`, `osmium`, and `shapely>=2.1`, then supply the South Korea PBF and the N35E129 HGT ZIP listed in [the source credits](references/SOURCES.md):

```sh
python3 busan/prepare-geography.py SOUTH_KOREA.osm.pbf N35E129.hgt.zip busan/geography.json
```

Set `BUSAN_REVIEW_DIR` to a directory when rendering to export labeled and per-district review frames. With Pillow installed and the credited photos downloaded under the names in [the source credits](references/SOURCES.md), build the sheets with:

```sh
python3 busan/compare.py REVIEW_DIR PHOTOS_DIR busan/comparisons
```
