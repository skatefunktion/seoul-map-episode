# City Map Episodes

Animated miniature city maps. Nine isometric districts assemble into a city, then the camera tours their landmarks. The geometry, motion and soundtracks are generated in code.

- **Seoul · 서울:** [1080p MP4](seoul/seoul-in-miniature.mp4) · [Labeled map](seoul/comparisons/labeled-wide.png) · [Project notes and comparisons](seoul/README.md)
- **Busan · 부산:** In development.

`engine/` contains the shared WebGL renderer, mesh helpers, and video encoder. Each city directory contains its own geography, models, motion, score, and render checks.

## Play in a browser

```sh
python3 -m http.server 8000
```

From the repository root, start the server above and open [localhost:8000/seoul/](http://localhost:8000/seoul/) in a WebGL 2 browser. The canvas player is silent; the MP4 includes the soundtrack.

## Render the MP4

Install Node.js 22+, Chrome or Chromium with WebGL 2, and FFmpeg with libx264. Run `node seoul/render.mjs` from the repository root. The renderer checks the scene and encodes 1,560 frames at 1920 × 1080 and 30 fps.

## Inspiration and credits

Inspired by Kevin Ngo’s [San Francisco](https://x.com/kevin_t_ngo/status/2123194632670748790) and [Tokyo](https://x.com/kevin_t_ngo/status/2125288449788019168) animations. Their videos and reference frames, and excerpts from Zaha Hadid Architects’ drawings, are not included for rights reasons. [Seoul photo references and licenses](seoul/references/SOURCES.md) are documented separately.
