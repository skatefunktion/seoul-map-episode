# 서울 · Seoul in miniature

[Watch the 52-second MP4](seoul-in-miniature.mp4), or run `python3 -m http.server 8000` from the repository root and open [the canvas player](http://localhost:8000/seoul/) in a browser. The player includes pause and frame seeking.

Seoul assembles as nine isometric district boxes on cream paper. Namsan opens the episode; the other eight boxes fill in along a shared road grid, from traced footprints and structures to local color washes. Close-ups visit each area before the cut back to the full 3 × 3 map. See [the reference analysis](ANALYSIS.md) for frame timings and projection, and [the photo study](references/PROPORTIONS.md) for the landmark proportions. The Seoul artwork and score are original and drawn or generated in code; the photos are not rendered assets.

The Han follows a shared, stylized west-to-east course through the waterfront boxes. Water stops at each slab edge; the roads between slabs stay dry. The [geography audit](GEOGRAPHY.md) shows the real landmark coordinates, what moved, and where the nine-plate layout still compresses or offsets features. This is an illustration, not a navigation map.

## Comparisons

- [Labeled 1495 review frame (before the Jamsil and perimeter update)](comparisons/labeled-wide.png) · [Korean/English inventory](comparisons/LABELS.md). Labels are not part of the video.
- [Jamsil sports complex before/after](comparisons/jamsil-fill-I.png) · [Four detached miniatures before/after](comparisons/perimeter-rebuild.png)
- Boat continuity: `node render.mjs` checks the depth-tested boat ID pixels across adjacent frames within each shot, in addition to route legality.
- Photo audit, matched before/after: [A](comparisons/rebuild-A.png) · [B](comparisons/rebuild-B.png) · [C](comparisons/rebuild-C.png) · [D](comparisons/rebuild-D.png) · [E](comparisons/rebuild-E.png) · [F](comparisons/rebuild-F.png) · [G](comparisons/rebuild-G.png) · [H](comparisons/rebuild-H.png) · [I](comparisons/rebuild-I.png) · [measurements and remaining simplifications](references/PROPORTIONS.md#landmark-photo-audit)
- Wide-shot revisions: [matched before/after at native resolution](comparisons/wide-fixes-wide.png) · [Gyeongbokgung and Gwanghwamun Square](comparisons/wide-fixes-a.png) · [COEX](comparisons/wide-fixes-h.png)
- [Mountain clearance: Bukhansan, Namsan and final wide shot before/after](comparisons/mountain-clearance.png)
- [Road and river vehicles: reference photos, native before/after crops and final wide shot](comparisons/vehicles.png) · [photo credits](references/SOURCES.md#vehicles)
- Latest revisions: [road vehicle profiles](comparisons/vehicle-shapes.png) · [Gwanghwamun Gate and Square](comparisons/gwanghwamun-gate.png)
- [Landmark pass: matched final wide shot at native resolution](comparisons/landmarks-wide.png) · [OSM layouts and placement](GEOGRAPHY.md#landmark-readability-pass) · [dimension and photo references](references/PROPORTIONS.md#landmark-readability-references)
- Landmark close-ups, before/after with reference photos: [A · Gwanghwamun](comparisons/landmarks-a.png), [B · Bukhansan](comparisons/landmarks-b.png), [C · Dongdaemun](comparisons/landmarks-c.png), [D · Yeouido](comparisons/landmarks-d.png), [E · Namsan / Namdaemun](comparisons/landmarks-e.png), [F · Seoul Forest / Seongsu](comparisons/landmarks-f.png), [G · Banpo](comparisons/landmarks-g.png), [H · COEX](comparisons/landmarks-h.png), [I · Jamsil](comparisons/landmarks-i.png).

- [Tower silhouettes: full-height N Seoul Tower photo and render, plus Lotte and 63 Building](comparisons/world-towers.png) · [measurements](references/PROPORTIONS.md#tower-silhouette-recheck)

- [Boat occlusion](comparisons/world-boats.png) and [water at slab edges](comparisons/world-crossings.png), before and after.
- [Geography overlay](comparisons/geography-overlay.png) and [earlier photo comparisons](comparisons/landmark-comparison.png).

## Render

Install Node.js 22 or newer, Chrome or Chromium with WebGL 2 support, and FFmpeg with libx264. Run:

```sh
node render.mjs
```

The script draws 1,560 frames at 1920 × 1080 using fixed increments of 1/30 second. Before encoding the H.264 MP4 it checks deterministic seeking, photo-based tower ratios, and movement footprints and collisions at each output frame. It also compares CPU ray/triangle visibility with the ID of the fragment that wins the GPU depth test for sampled actor pixels in seven frames. The AAC score is unchanged and the WebGL preview is silent. Set `CHROME` or `FFMPEG` if your executables have other names, or pass an output filename as an argument.

Road, rail, bridge, water and walking routes share the isometric coordinates of the WebGL scene. The scene uses world-space triangle meshes and an orthographic depth buffer rather than ordering district images or masking actors with collision proxies. Building and prop models use flat face colors and edge strokes; Korean signs are rasterized in Gowun Dodum and placed on the mesh faces. The simulation tests each actor's footprint and height before advancing it; a blocked actor waits. Physical collision uses simplified volumes sampled at output frames, not swept collision between frames or a rigid-body simulation.

The bundled Gowun Dodum Regular font is distributed under the [SIL Open Font License](../engine/OFL.txt). The animation has no external assets or runtime network dependencies.

Visible surfaces are composited with screen-space ink from the depth and normal buffers at 1080p. Roof tiles, painted timber, foliage highlights and granite strata are flat-color parts of the same meshes, not layers drawn over the scene.

The district activity check uses the crowds pass as its new floor, retaining the guarantees from the Canvas revision `ea13e2b`. It measures minimum district walkers, placed props, and peak active actors in the final wide shot. Counts exclude trees, buildings, embedded prop figures, shared road and crosswalk actors, and line effects such as the bridge fountain. Counts describe submitted objects, not pixels left visible after occlusion. A separate crowd check looks for non-collinear walkers and opposing movement, checks both approaches to each signalized crossing, and rejects crossing movement outside the walk phase.

At frame 1495, the wide-shot visibility check compares isolated render masks of N Seoul Tower and Gwanghwamun Square. It rejects more than 2% projected tower overlap on the plaza or either statue and requires at least 60% of each mask to remain visible in the full scene.

The mountain clearance check clips the rendered terrain triangles against each building and prop footprint in Bukhansan and Namsan. It rejects terrain above the base anywhere within a footprint, including intersections that miss all four corners. N Seoul Tower's base sits on a level retaining platform at the summit.
