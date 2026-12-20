# 서울 · Seoul in Miniature

A 52-second animated map of Seoul. Nine miniature districts assemble into an isometric city, then the camera visits landmarks from Gyeongbokgung and Bukhansan to Seoul Forest and Jamsil. The geometry, motion and soundtrack are generated in code.

[Download the 1080p MP4](kevin-style/seoul-in-miniature.mp4) · [Explore the labeled map](kevin-style/comparisons/labeled-wide.png) · [Project notes and comparisons](kevin-style/README.md)

## Play in a browser

```sh
python3 -m http.server 8000 --directory kevin-style
```

Open [localhost:8000](http://localhost:8000) in a WebGL 2 browser. The canvas player is silent; the MP4 includes the soundtrack.

## Render the MP4

Install Node.js 22+, Chrome or Chromium with WebGL 2, and FFmpeg with libx264. Run `node kevin-style/render.mjs`. The renderer checks the scene and encodes 1,560 frames at 1920 × 1080 and 30 fps.

## Inspiration and credits

Inspired by Kevin Ngo’s [San Francisco](https://x.com/kevin_t_ngo/status/2123194632670748790) and [Tokyo](https://x.com/kevin_t_ngo/status/2125288449788019168) animations. Their videos and reference frames, and excerpts from Zaha Hadid Architects’ drawings, are not included for rights reasons. [Photo references and licenses](kevin-style/references/SOURCES.md) are documented separately.
