#!/usr/bin/env python3
"""Ritar appikonerna (kräver Pillow): en vit pratbubbla med ¡Hola! på röd och gul botten."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "icons"
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
S = 1024


def draw(scale, rounded):
    img = Image.new("RGBA", (S, S), "#e8452c")
    d = ImageDraw.Draw(img)
    d.rectangle((0, S * .7, S, S), fill="#ffc531")
    k = lambda v: S / 2 + (v - .5) * S * scale
    for dy, col in ((.025, "#8f2413"), (0, "#ffffff")):
        d.rounded_rectangle((k(.1), k(.22 + dy), k(.9), k(.66 + dy)), radius=S * .13 * scale, fill=col)
        d.polygon([(k(.27), k(.62 + dy)), (k(.47), k(.62 + dy)), (k(.26), k(.83 + dy))], fill=col)
    f = ImageFont.truetype(FONT, int(S * .22 * scale))
    d.text((k(.5), k(.435)), "¡Hola!", font=f, fill="#e8452c", anchor="mm")
    if rounded:
        m = Image.new("L", (S, S), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, S - 1, S - 1), radius=S * .22, fill=255)
        img.putalpha(m)
    return img


OUT.mkdir(exist_ok=True)
for name, size, scale, rounded in (("icon-192", 192, 1, True), ("icon-512", 512, 1, True),
                                   ("maskable-512", 512, .78, False), ("apple-touch-icon", 180, 1, False)):
    im = draw(scale, rounded).resize((size, size), Image.LANCZOS)
    (im if rounded else im.convert("RGB")).save(OUT / f"{name}.png", optimize=True)
