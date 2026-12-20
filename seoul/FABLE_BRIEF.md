# Claude Code prompt · Seoul in miniature (Fable 5.2)

Use **Fable 5.2** to rebuild the code-drawn Seoul animation in this directory. The current MP4 and `map.js` are the baseline, not the target. The owner's feedback: the current art looks squashed, the originals visibly fill in over time, and the Seoul landmark silhouettes need to be rebuilt from real photographs. Use the photos as geometry references, not rendered sprites. Leave the source videos out of the deliverable.

## Format and cuts

- Deliver exactly nine separate, thin, individually outlined isometric boxes on a 3 × 3 ground grid, divided by narrow road bands, not a continuous city or nine islands scattered on cream. No SF-style satellite boxes. No titles, captions, UI, legend or dialogue in the video; signs may live in the scene. Use bundled **Gowun Dodum Regular** (`GowunDodum-Regular.ttf`, CSS family `Gowun`) for every Korean inscription; load it before capture and check real glyphs.
- **1920 × 1080, 30 fps, 1,560 deterministic frames, 52.000 seconds**, H.264 with the **existing stereo AAC music** (keep `score.mjs` and audio settings intact). Keep the cut/visit arrays, including both wides:

  ```js
  const cuts  = [0,65,260,390,520,650,780,910,1040,1170,1300,1430,1560];
  const visit = [4,null,5,2,1,0,3,6,7,8,4,null];
  ```

  Frames 0–64: completed center in close-up. 65–259: hard cut to locked wide; roads and center are already there, eight other boxes fill in place. 260–1429: hard cuts through the districts, including a wider return to the center. 1430–1559: hard cut to the complete nine-box map and hold with motion.
- Preserve current box IDs and Tokyo's front/back layout: ground-grid rows **A B C / D E F / G H I**, where the image reads A at the back, D/B next, G/E/C across the middle, H/F next, I at the front. Relative Seoul geography takes precedence over literal distance: mountains north, palace/Bukchon north of central Namsan, DDP and Cheonggyecheon east of the palace, Seoul Forest further east, Yeouido west, Banpo south of the center, Jamsil/Lotte east/southeast and Gangnam south. Preserve the Han's west-to-east run, west-side Yeouido/Bamseom, and the geographically appropriate ordering of crossings (e.g. Banpo before Hannam west-to-east). Use shared river/road/tracks geometry across the box boundaries where paths connect; keep gaps/slabs readable. This is an illustration, not a street map.

## Projection: fix the geometry, not the canvas

In native wide frames the Tokyo tile edges fit rise/run .547–.554 (**28.68–28.99°**), SF .537–.557 (**28.24–29.12°**), Seoul .519–.522 (**27.43–27.56°**). Start with **s = .548 (28.72°)** for Tokyo, not a nominal 2:1 or exact 30°. This is a measured image-space target, not a claim about the originals' source camera or CSS. See [ANALYSIS.md](ANALYSIS.md#native-projection-and-the-footprint-fix) for frame IDs and fit samples.

Use screen X right, Y down; +u projects down-right, +v down-left, +height straight up. With common `iso(u,v) = [u-v, s*(u+v)]`, derive centered footprint vertices by projecting `[-w/2,-d/2], [w/2,-d/2], [w/2,d/2], [-w/2,d/2]` and adding the screen center. The old `plot()` hard-codes `.28`, yielding footprint slopes ±.56 while slabs/streets use ±.52; those are two **different diagonal bases**, not a vertical footprint edge. Fix sign shear via its actual wall edge, convert `prism()` and other independent world-axis geometry as needed, and keep occlusion geometry in lockstep. Project world circles by sampling in ground coordinates; draw tower/dome profiles with intentional geometry, not with a global Y stretch. Keep the equal X/Y camera scale and 16:9 backing store/preview. Compare non-square footprints, round plazas and rooftops in the stills.

## Reveal timing and method

Read [the consecutive-frame source analysis](ANALYSIS.md#assembly-at-30-fps). Use Tokyo's first visible footprint targets (frames **73, 98, 131, 147, 166, 179, 197, 212** for **F, H, B, D, C, G, I, A**) and substantial completion around **106, 139, 171, 183, 207, 218, 238, 255**. These are visual targets, not original code keyframes. SF shows the same reveal grammar at a more compressed pace.

1. Keep the road network and central scene fixed; reveal each new footprint with a short ~2–4 frame thin stroke. In each box, time separate hero, support, terrain/water, prop and local motion objects. For each hero, use its own subgroup order: e.g. tower crown/antenna marks followed by the shaft tying into its base; roof marks followed by columns and a nearby roof; bridge supports followed by the deck; market canopy followed by bays and stalls. Use local ordering specific to Seoul while matching Tokyo's overall beats.
2. Overlap neighboring object starts by a few frames (about 3–8 frames of stagger in dense groups). Trace connected structural lines over ~5–15 frames; follow with ~4–10 frames of local face/roof/patch fills. A short deterministic ease-out for stroke coverage and a soft seeded fill that rolls in and settles are reasonable targets; source easing curves are not recoverable. Start paths at their final positions and avoid whole-object drops or uniform scaling as the default. Let color occupy progressively more of each face, water or lawn patch before fine accents, not merely fade a completed slab bitmap. Respect depth and anchors; no paper holes in finished frames.
3. Keep cars, buses/trams or subway, bicycles, boats and people moving where their routes fit the district. Road activity can precede the fill, while local figures/props animate after their place resolves; not every walker needs an individually visible reveal in a wide shot. Use a per-object timeline/deterministic draw from frame number; static caches are fine for already-resolved geometry, not as the sole whole-tile alpha/saturation fade.

## Rebuild each district from its references

Photo names below are relative to [references/](references/). Use [PROPORTIONS.md](references/PROPORTIONS.md) for the measured pixel pairs, visible counts, perspective caveats and modeling cues; [SOURCES.md](references/SOURCES.md) identifies each original, author and license. These are visual anchors, not literal miniature scales between unrelated districts.

| ID | Scene | Photos and key modeling requirements |
|---|---|---|
| 0 / A | Bukhansan | `bukhansan.jpg`: offset granite masses and a wooded saddle, broad exposed face ~.53 H:W, not a cone. |
| 1 / B | Dongdaemun / Gwangjang | `ddp.jpg`, `ddp-night.jpg`: low silver shell (~.22 H:W in the wide) with varying curvature, an undercut and following panel seams. `gwangjang-market.jpg`: two tight parallel stall rows beneath lit overhead signs and canopy. |
| 2 / C | Seongsu / Seoul Forest | `seoul-forest.jpg`: asymmetrical banks, reed beds and varied trees; set the park beside its Han-side context. |
| 3 / D | Gyeongbokgung / Bukchon | `geunjeongjeon-front.jpg`, `geunjeongjeon-side.jpg`: ~.44 H:W hall, upper eave ~.92× the lower, two stone terraces. `gwanghwamun.jpg`: two roofs and three arches, ~.61 core H:W. `bukchon.jpg`: slight upturned tile roofs, stone/traditional façades and sloped alleys. |
| 4 / E | Namsan / Namdaemun | `n-seoul-tower-profile.jpg`: narrow pale stem, pod at ~30–55% of visible height, long segmented antenna; `n-seoul-tower.jpg` for terrain/context only. `namdaemun-market.jpg`: narrow street and layered sign/awning bands. |
| 5 / F | Jamsil | `lotte-world-tower.jpg`, `lotte-world-tower-skyline.jpg`: ~5.6:1 tower silhouette, gentle taper to ~.6× base width at .75 height and ~.26× near the tip. `jamsil-stadium.jpg`, `jamsil-stadium-aerial.jpg`: low oval bowl (~.27 H:W in the high view), open track, continuous rim and distinct seating decks, not a baseball park. |
| 6 / G | Yeouido | `63-building.jpg`, `63-building-day.jpg`: ~3.4:1 golden mostly parallel shaft, near-flat top, broad mullioned faces; no Lotte-like tapered spire. |
| 7 / H | Banpo / Hangang Park | `banpo-bridge.jpg`, `banpo-decks.jpg`, `banpo-fountain.jpg`: repeat concrete pier frames under two stacked flat decks, with arc jets out of the upper deck. Photos establish a minimum visible count, not the bridge's total. `sevit.jpg`: connected low curved pavilions at water level. |
| 8 / I | Gangnam | `gangnam-station.jpg`: foreground glass-and-ribbed exit canopy (~.82 H:W) over descending stairs, surrounded by commercial fronts; no generic skyscraper-only block. |

## Drawing style and composition

Use the native-size observations in [STYLE_DIFF.md](STYLE_DIFF.md), not a generic watercolor filter. Compose one coherent hero-led scene per box, with a few individually recognizable supporting buildings (typically 3–6 where the place calls for buildings), varied shopfronts, height, roofline and hues. Don't refill the tiles with repetitive tiny blocks or paint over all the neutral ground. Give streets and parks real scene-specific details (awnings, benches, signs, lamps, cherry trees, stalls, tents and boardwalks).

- Main silhouettes: crisp dark near-black brown `#2e2a24` / `#37332b`, about 2.5–3 px in native 1080p close-ups on main edges, finer secondary strokes; avoid making all outlines the same thickness. Light rim and warm slab sides (Tokyo side `#ada28c`), short warm contact shadows.
- Flat faces with one clear shade step, spare broken hatching and very fine paper grain. Paper `#f1ede3` / `#f2ece3`; road `#dfd7ca` / `#ddd9cf`; brick `#ab4a32` / `#984b43`; roof slate `#61697b`, shade navy `#3d4961`; lawn `#b9cc91`, blossoms `#d497aa`, pale water `#abcae3` / `#a7c9e3`. Keep strong accents local. Water uses sparse broken curved ripples and flecks; boats have sides, decks and wakes.
- Compare analogues at native zoom. Selected original close-ups showed figures 45–60 px tall, car length 130–155 px and crowns 80–130 px; use these to judge readability, not as world-unit mandates. Give figures heads, body color and distinct poses, and boxy vehicles separate glazing/wheels. Trees favor a single outlined crown with a highlight; hanok eaves and windows need distinct readable edges, not dense repetitive grids.

## Render and review (future rebuild only)

1. Obtain the locally decoded source videos if not already on the machine (reference posts: [SF](https://x.com/kevin_t_ngo/status/2123194632670748790), [Tokyo](https://x.com/kevin_t_ngo/status/2125288449788019168)). In the preparation workspace they are `/home/ubuntu/repos/seoul-map-verification/original-sf.mp4` and `original-tokyo.mp4` in that same directory. Do not publish or embed them. Preserve the old Seoul MP4 for comparison; start with a different render output filename.
2. [README.md](README.md) covers Node ≥22, Chrome/Chromium and FFmpeg (libx264). Run `node --check map.js`, then `node render.mjs seoul-rebuild.mp4`. The renderer uses local HTTP, Chrome CDP, `atlas.ready` then `atlas.capture`; require `Deterministic seek check passed; encoding 1560 frames at 30 fps.` Also seek to shuffled assembly frame numbers and compare captures against sequential ones so cache state does not change the reveal.
3. Use `ffprobe -v error -count_frames -show_streams -show_format seoul-rebuild.mp4` to verify H.264, 1920×1080, 30/1, 1560 decoded video frames, 52 s, and stereo AAC. Compare same-command audio hashes before/after, e.g. `ffmpeg -v error -i seoul-rebuild.mp4 -map 0:a:0 -f md5 -` (compare to the saved baseline MP4). Decode frames immediately before/after all cut boundaries and confirm hard cuts and interior motion in each shot; inspect Korean glyphs and clipping. Do not replace the existing music.
4. Produce and **visually compare all three sheets**: (a) each landmark against its photo, with labels and license credits; use comparison crops to judge silhouette, roof/tiers, deck placements, taper and open spaces; (b) Tokyo/Seoul assembly by frame number, including frame 65 and several outline → ink → fill frames per box, plus 259/260; (c) native wides from SF (e.g. 1470), Tokyo and Seoul (1470), matched in composition rather than forcing a timestamp on SF; include previous Seoul for before/after. Never disguise differences by stretching a sheet's frames. Inspect hero close-ups in addition to wides. Iterate on any mismatch in proportions, silhouettes, reveal timing, geometry, or composition before treating the MP4 as final.

Report the rendered MP4 specs, all three comparison paths, what was measured and what still differs. Follow the owner's branch/no-push/no-merge instructions; do not publish or merge without approval.
