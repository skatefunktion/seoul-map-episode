# City Map Episodes

Animated miniature city maps. Nine isometric districts assemble into a city, then the camera tours their landmarks. The geometry, motion and soundtracks are generated in code.

- **Seoul · 서울:** [1080p MP4](seoul/seoul-in-miniature.mp4) · [Labeled map](seoul/comparisons/labeled-wide.png) · [Project notes and comparisons](seoul/README.md)
- **Busan · 부산:** [1080p MP4](busan/busan-in-miniature.mp4) · [Labeled map](busan/comparisons/labeled-wide.png) · [Project notes and comparisons](busan/README.md)

`engine/` contains the shared WebGL renderer, mesh helpers, and video encoder. Each city directory contains its own geography, models, motion, score, and render checks.

## Play in a browser

```sh
python3 -m http.server 8000
```

From the repository root, start the server above and open [Seoul](http://localhost:8000/seoul/) or [Busan](http://localhost:8000/busan/) in a WebGL 2 browser. The canvas players are silent; the MP4s include the soundtrack.

## Render the MP4

Install Node.js 22+, Chrome or Chromium with WebGL 2, and FFmpeg with libx264. Run `node seoul/render.mjs` or `node busan/render.mjs` from the repository root. Each renderer checks the scene and encodes 1,560 frames at 1920 × 1080 and 30 fps.

## Inspiration and credits

Inspired by Kevin Ngo’s [San Francisco](https://x.com/kevin_t_ngo/status/2123194632670748790) and [Tokyo](https://x.com/kevin_t_ngo/status/2125288449788019168) animations. Their videos and reference frames, and excerpts from Zaha Hadid Architects’ drawings, are not included for rights reasons. See the [Seoul](seoul/references/SOURCES.md) and [Busan](busan/references/SOURCES.md) reference credits.
