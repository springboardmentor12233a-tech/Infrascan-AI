
from pathlib import Path
from PIL import Image, ImageDraw
import math

BASE = Path(__file__).resolve().parent / "misclassified_images"

folders = [
    "D_CD_to_D_UD",
    "P_CP_to_P_UP",
    "W_CW_to_W_UW",
]

for folder_name in folders:
    folder = BASE / folder_name
    files = sorted([
        p for p in folder.iterdir()
        if p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")
    ])[:24]

    if not files:
        print("No images:", folder_name)
        continue

    cell_w, cell_h = 200, 180
    columns = 4
    rows = math.ceil(len(files) / columns)

    sheet = Image.new(
        "RGB", (columns * cell_w, rows * cell_h), "white"
    )
    draw = ImageDraw.Draw(sheet)

    for i, path in enumerate(files):
        image = Image.open(path).convert("RGB")
        image.thumbnail((190, 145))

        x = (i % columns) * cell_w
        y = (i // columns) * cell_h

        sheet.paste(image, (x + 5, y + 5))
        draw.text(
            (x + 5, y + 153),
            path.name[:25],
            fill="black"
        )

    output = BASE / f"{folder_name}_preview.jpg"
    sheet.save(output, quality=90)
    print("Created:", output)

print("Preview generation completed.")
