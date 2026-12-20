# Scale and framing

The wide sheet (not included in this public snapshot) uses frame 1495 (49.83 s) in all four videos. Frame fill is the width and height of the **bounding rectangle** of the nine core boxes and their architecture, not the fraction of painted pixels. The horizontal measurement uses the outer slab tips; the vertical span runs from the top of the architecture to the lowest slab tip. Measurements come from native 1920 × 1080 frames using dark-pixel extrema in bands through those endpoints. San Francisco's peripheral scenes, road extensions and passing vehicles are excluded. Tokyo Tower nearly touches the top of its wide shot, so its height in that shot is a visible lower bound.

| Wide shot | Bounds (pixels) | Width × height of frame |
|---|---:|---:|
| San Francisco | 1596 × 879 | 83.1% × 81.4% |
| Tokyo | 1618 × 1069 | 84.3% × 99.0% |
| Seoul before | 1582 × 883 | 82.4% × 81.8% |
| Seoul revised | 1628 × 932 | 84.8% × 86.3% |

## Tour framing

The tour sheet (not included in this public snapshot) shows the width of the featured slab as a percentage of the full frame width, not of the total visible city. Tokyo values are approximate measurements between slab tips; Seoul values are calculated from the actual uniform camera zoom and slab geometry. A complete slab's projected depth occupies roughly the same percentage of frame height (about 0.97 × the width fraction, plus the thin side face). Adjacent boxes are intentionally allowed to enter or leave the crop.

| Frame | Seoul stop | Tokyo slab width | Seoul before → revised |
|---:|---|---:|---:|
| 30 | Opening Namsan | 77% | 72% → 60% |
| 325 | Jamsil | 75% | 69% → 62% |
| 455 | Seoul Forest | 74% | 69% → 72% |
| 585 | Dongdaemun | 75% | 69% → 73% |
| 715 | Bukhansan | 75% | 69% → 74% |
| 845 | Gyeongbokgung | 74% | 69% → 73% |
| 975 | Yeouido | 75% | 69% → 73% |
| 1105 | Banpo | 73% | 69% → 72% |
| 1235 | Gangnam | 75% | 69% → 73% |
| 1365 | Namsan return | 64% | 60% → 62% |

In San Francisco's normal tour shots the featured slab is roughly **66–72%** of the frame width (e.g. Golden Gate at 8 s ≈ 66%, Ferry Building at 18 s ≈ 72%, ballpark at 25 s ≈ 68%). The City Hall entrance insert at 35 s crops the box; the later wider City Hall view at 41 s is roughly 54%. Seoul follows the Tokyo cut sequence. The wider lens on the opening Namsan and Jamsil shots deliberately keeps the taller spires and foreground in the frame instead of matching Tokyo's slab percentage at the cost of cropping them.

## Object ratios

These are representative samples, not averages over all objects. Widths are projected horizontal spans; height is the rise from the base to the top, not the total diagonal silhouette. Both are normalized by the projected tip-to-tip width of the featured slab, so they are independent of resolution and camera zoom. The reference readings are estimates from the native wide and tour frames; the Seoul measurements use the drawn footprint/height and the same normalization.

| Sample | SF | Tokyo | Seoul before → revised |
|---|---:|---:|---:|
| Tall hero footprint width / height | 0.14 / 0.41 | 0.34 / 0.62 | 0.12 / 0.52 → 0.14 / 0.63 |
| Typical support footprint width / wall height | 0.11 / 0.05 | 0.23 / 0.15 | 0.15 / 0.07 → 0.22 / 0.10 |
| Standing person height | 0.036 | 0.046 | 0.049 → 0.053 |
| Typical car projected width | 0.10 | 0.11 | 0.081 → 0.090 |

Tall heroes are one Golden Gate tower, Tokyo Tower and N Seoul Tower (footprint at their structural bases, not the wider grounds). For supporting buildings, the readings use a house beside the SF waterfront, the white billboard building in Tokyo's crossing shot and the blue-signed building on the Banpo block. Figures and cars are sampled from occupied tour streets. Seoul's figures were already close to the reference scale; practical road width limits car growth.

The wide framing and larger structures reduce the exposed ground, but Tokyo still has a taller skyline silhouette and larger building masses in some districts. Seoul's shorter real-world silhouettes, especially DDP and waterfront pavilions, lead by footprint and visual prominence rather than becoming tall towers. Bukhansan and the Han still read as open geography rather than urban frontage.

The stroke cap is unchanged. At native 1080p, luma-105 perpendicular crossings measure **1.67 px** on the revised palace slab edge (frame 845, 320 scanlines) and **1.64 px** on the revised Banpo building edge (frame 1105, 61 scanlines), compared to **1.58 px** and **1.70 px** respectively before. These are local samples, not a uniform screen-space stroke width.
