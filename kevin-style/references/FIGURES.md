# Figure reference study

## Building-relative revision

The nominal Seoul façade storey is 4.65 model units (about 3 m); a standing adult is now 2.64 units (about 1.70 m), or **0.57 of a storey**, rather than 12.18 units (**2.62 storeys**). Individual façade pitches are adjusted to the height of their building. The tour view also shows some depth in the projected outline, so the silhouette-to-storey ratio in pixels is not identical to the model-unit ratio.

In Tokyo frame 845, three stacked windows on the left building's plain wall have a vertical pitch of about 57 px, measured at the same horizontal position; nearby unobstructed adults span roughly 58–65 px from head to shoes. That is about **1.0–1.1 window pitches** in that shot, not a universal Tokyo ratio. Directly matching that sample would make the new people roughly storey-height, so Seoul uses the requested building-relative human scale instead. Tokyo remains the reference for the head and clothing treatment.

The rendering check normalizes the seven sample figures' silhouette heights by the projected nominal storey at the same zoom. It retains the head-to-body and shirt color checks, with one pixel of raster tolerance on the heights. See the Tokyo / Seoul before / Seoul after native-resolution comparison (not included in this public snapshot).

## Previous figure pass

The native-resolution crops in the people comparison (not included in this public snapshot) are taken from 1920 × 1080 video without rescaling. The sample is a handful of readable adults, not a measurement of every character or pose in Tokyo.

| Measurement | Tokyo crosswalk, frame 845 | Seoul before, frame 294 | Revised Seoul, projected render audit |
|---|---|---|---|
| Standing/walking height | ~58–69 px | ~48–54 px | 64–68 px |
| Widest visible span | ~22–28 px | ~8–11 px | 20–23 px |
| Head including hair/hat | ~20–31 px high | ~9–13 px high | 30 px high, 20 px wide |
| Head height ÷ figure height | ~.32–.47 | ~.18–.24 | .441–.469 |
| Top saturation (median) | ~.55 | ~.28 | .486 |
| Top luma (median, 0–255) | ~124 | ~64 | 160 |

Tokyo dimensions were estimated from silhouettes around the blond, pink, red and green crossing figures and the salmon-shirt figure at the lower left of the Tokyo crop. Seoul-before dimensions use unobstructed walkers in the corresponding Seoul crop. Limbs and hair are included; accessories are not. A 3 × 3 patch around each of six readable Tokyo tops provided the reference RGB samples. Saturation is HSV saturation and luma is gamma-encoded Rec. 709. Old Seoul torso samples used individual pixels because the interior was too thin for a clean 3 × 3 patch.

Approximate encoded Tokyo swatches:

| Surface | Sample colors |
|---|---|
| Tops | lavender `#9e97b2`, dusty pink `#bb7d8c`, tomato `#c32d38`, green `#5a9f7a`, coral `#cc5343` |
| Bottoms | khaki `#a08667`, slate `#43444d`, blue `#456e9b`, olive `#595a35` |
| Skin | `#644a3f`, `#c59483`, `#c9a4a0`, `#faece8` |
| Hair | charcoal `#312d2a`, brown `#623f2f`, blond `#c49f59` |

Tokyo has readable arms and separated feet in mid-stride. Its visible figure contours are generally about one native pixel at the sampled head and sleeve edges; bangs and shadows blend with the contours. Dark hair edges sample charcoal (e.g. `#231f17`), and the blond/colored edges can be lighter brown (`#6d613c`, `#5e4c3f`). The previous Seoul shader mixed dark ink into both sides of depth/normal edges, leaving little uninked interior on its narrow figures. The revised figure pass uses a warm `#705c50` ink target with lower opacity, concentrated on the inside edge. Architecture and scenery keep the existing outline treatment.

The automated check renders all seven shirt variations using the production moving-figure path, camera projection, depth buffer and ink composite at Gangnam tour zoom. It reads the head and body masks from the ID buffer and samples the composited shirt pixels. The check uses tolerance around the Tokyo observations to accommodate walk pose, fill light and rasterization. It checks a clear sample rather than requiring those dimensions when a character is seated, occluded, or photographed at a different tour zoom.
