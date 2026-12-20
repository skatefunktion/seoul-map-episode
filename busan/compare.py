"""Build the Busan photo/model comparison sheets from separately credited photos."""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


PHOTOS = {
    "A": [("geumjeong", "Rémi Cormier", "CC BY-SA 3.0", 220), ("beomeosa", "avantsteve", "CC BY 2.0", 120)],
    "B": [("cinema", "399scout", "CC BY-SA 4.0", 130), ("bexco", "Michiel1972", "CC BY-SA 3.0", 140)],
    "C": [("yonggungsa", "박혜민", "CC BY-SA 3.0", 135)],
    "D": [("station", "Steve46814", "CC BY-SA 3.0", 123), ("tower", "Mobius6", "CC BY-SA 4.0", 106),
          ("market", "Mobius6", "CC BY-SA 4.0", 134)],
    "E": [("gwangalli", "Kht0466", "CC BY-SA 4.0", 164), ("gwangan", "Glabb", "CC BY-SA 3.0", 285)],
    "F": [("haeundae", "Brit in Seoul", "CC BY-SA 4.0", 170),
          ("lct-completed", "생각하는 나무", "CC BY-SA 4.0", 144)],
    "G": [("gamcheon", "Bl00dnFl4mes", "CC BY-SA 4.0", 237)],
    "H": [("huinnyeoul", "Yeoncong323", "CC BY-SA 4.0", 137), ("taejongdae", "Christophe95", "CC BY-SA 4.0", 100)],
    "I": [("skywalk", "S099001", "CC BY-SA 4.0", 96), ("oryukdo", "Wonho E", "CC BY-SA 3.0", 110)],
}


def place(sheet, image, x, y, width, height):
    image = ImageOps.contain(image, (width, height), Image.Resampling.LANCZOS)
    sheet.paste(image, (x + (width - image.width) // 2, y + (height - image.height) // 2))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("review", type=Path, help="Directory generated with BUSAN_REVIEW_DIR")
    parser.add_argument("photos", type=Path, help="Source photos named as in references/SOURCES.md")
    parser.add_argument("output", type=Path, help="Output directory for comparison PNGs")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    frames = json.loads((args.review / "framing.json").read_text(encoding="utf-8"))
    font = Path(__file__).resolve().parents[1] / "engine" / "GowunDodum-Regular.ttf"
    title, sub, small = (ImageFont.truetype(str(font), size) for size in (40, 27, 21))
    for key, refs in PHOTOS.items():
        sheet = Image.new("RGB", (1440, 222 + 420 * len(refs)), "#f2ece3")
        draw = ImageDraw.Draw(sheet)
        tour = frames[key]
        draw.text((48, 29), f"부산 · {key}   Photo / model", font=title, fill="#334c51")
        draw.text((50, 90), f"Episode frame {tour['frame']}  ·  Reference viewpoints differ from the miniature",
                  font=small, fill="#576661")
        draw.text((62, 151), "Wikimedia Commons photo", font=sub, fill="#334c51")
        draw.text((752, 151), "Detail from the episode", font=sub, fill="#334c51")
        with Image.open(args.review / f"{key}.png") as frame:
            for i, ((photo, author, license_name, radius), (name, point)) in enumerate(zip(
                    refs, tour["positions"], strict=True)):
                top = 193 + i * 420
                draw.line((44, top, 1396, top), fill="#cbbfa9", width=2)
                draw.text((53, top + 10), name, font=sub, fill="#334c51")
                with Image.open(args.photos / f"{photo}.jpg") as source:
                    place(sheet, ImageOps.exif_transpose(source).convert("RGB"), 46, top + 54, 645, 319)
                x, y = map(round, point)
                crop = frame.crop((max(0, x - radius * 2), max(0, y - radius),
                                   min(frame.width, x + radius * 2), min(frame.height, y + radius)))
                place(sheet, crop.convert("RGB"), 745, top + 54, 645, 319)
                note = " · Plaza from the station" if photo == "station" else ""
                draw.text((52, top + 377), f"{author} · {license_name}{note}", font=small, fill="#576661")
        sheet.save(args.output / f"photo-model-{key}.png", optimize=True)
    with Image.open(args.review / "labeled-wide.png") as wide:
        wide.save(args.output / "labeled-wide.png", optimize=True)
    print(f"Busan comparison export: {len(PHOTOS)} photo/model sheets and one labeled wide shot")


if __name__ == "__main__":
    main()
