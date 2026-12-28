"""Generate pixel-exact photorealistic translucent plastic & cardboard front bezel overlays.

Creates RGBA PNG overlays in `web/img/cases/`:
  - ps4_bezel.png      (translucent royal-blue molded Blu-ray shell rim + curved top lip + acetate sheen)
  - switch_bezel.png   (crystal-clear narrow Switch plastic rim + vertical hinge sheen)
  - n64_bezel.png      (matte fibrous cardboard box edge wear + tuck-flap crease shading)
  - switch_tray_fallback.jpg / n64_tray_fallback.jpg (studio-lit fallback interiors if scans absent)

Usage:
    python scripts/build_case_overlays.py
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT_DIR = Path(__file__).resolve().parent.parent / "web" / "img" / "cases"


def _rounded_mask(w: int, h: int, radius: int) -> Image.Image:
    mask = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(mask)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=radius, fill=255)
    return mask


def build_ps4_bezel(path: Path) -> None:
    """Authentic PlayStation 4 royal-blue molded translucent Blu-ray case frame (135x170 -> 675x850)."""
    w, h = 675, 850
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    # Outer molded blue translucent frame (wider at top for the iconic curved Blu-ray lip!)
    top_lip = 30
    side_rim = 14
    bot_rim = 16
    left_rim = 12
    outer_r = 22

    # 1. Translucent royal blue body of the molded shell frame
    shell = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shell)
    sd.rounded_rectangle([0, 0, w - 1, h - 1], radius=outer_r, fill=(0, 62, 165, 228))

    # Punch out the paper-insert window cleanly so the HD cover art shines through underneath!
    win_box = [left_rim, top_lip, w - side_rim, h - bot_rim]
    win_mask = Image.new("L", (w, h), 255)
    wd = ImageDraw.Draw(win_mask)
    wd.rounded_rectangle(win_box, radius=4, fill=0)
    shell.putalpha(
        Image.composite(shell.getchannel("A"), Image.new("L", (w, h), 0), win_mask)
    )
    img = Image.alpha_composite(img, shell)

    # 2. Glossy white-blue specular highlight along the top curved Blu-ray lip & right rim
    spec = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    spd = ImageDraw.Draw(spec)
    spd.rounded_rectangle([3, 3, w - 4, top_lip - 4], radius=12, fill=(140, 200, 255, 110))
    spd.line([(20, 6), (w - 28, 6)], fill=(235, 248, 255, 210), width=4)
    # Right translucent edge refraction highlight
    spd.line([(w - 6, 18), (w - 6, h - 18)], fill=(120, 190, 255, 165), width=4)
    # Left spine hinge specular crease
    spd.rectangle([left_rim + 4, top_lip, left_rim + 13, h - bot_rim], fill=(255, 255, 255, 42))
    spd.rectangle([left_rim - 1, top_lip, left_rim + 3, h - bot_rim], fill=(0, 12, 42, 115))
    spec = spec.filter(ImageFilter.GaussianBlur(radius=1.4))
    img = Image.alpha_composite(img, spec)

    # 3. Clear acetate outer plastic sleeve diagonal studio reflection over the cover window
    glare = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glare)
    gd.polygon(
        [(left_rim, top_lip), (int(w * 0.54), top_lip), (int(w * 0.16), h - bot_rim), (left_rim, h - bot_rim)],
        fill=(255, 255, 255, 24),
    )
    gd.polygon(
        [(int(w * 0.58), top_lip), (int(w * 0.65), top_lip), (int(w * 0.27), h - bot_rim), (int(w * 0.20), h - bot_rim)],
        fill=(255, 255, 255, 14),
    )
    glare = glare.filter(ImageFilter.GaussianBlur(radius=6))
    img = Image.alpha_composite(img, glare)

    # 4. Crisp inner bevel shadow where the paper slip sits beneath the blue plastic lip
    bevel = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bevel)
    bd.rounded_rectangle(win_box, radius=4, outline=(0, 20, 68, 175), width=3)
    bd.rounded_rectangle([1, 1, w - 2, h - 2], radius=outer_r, outline=(95, 170, 255, 150), width=2)
    img = Image.alpha_composite(img, bevel)

    # Clip final image cleanly to rounded outer corners
    outer_alpha = Image.composite(img.getchannel("A"), Image.new("L", (w, h), 0), _rounded_mask(w, h, outer_r))
    img.putalpha(outer_alpha)
    img.save(path, "PNG")


def build_switch_bezel(path: Path) -> None:
    """Authentic Nintendo Switch crystal-clear narrow plastic case rim (105x170 -> 525x850)."""
    w, h = 525, 850
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))

    top_lip, side_rim, bot_rim, left_rim = 16, 12, 14, 10
    outer_r = 18

    # Frosted clear crystal edge frame
    shell = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shell)
    sd.rounded_rectangle([0, 0, w - 1, h - 1], radius=outer_r, fill=(235, 242, 250, 125))

    win_box = [left_rim, top_lip, w - side_rim, h - bot_rim]
    win_mask = Image.new("L", (w, h), 255)
    ImageDraw.Draw(win_mask).rounded_rectangle(win_box, radius=3, fill=0)
    shell.putalpha(Image.composite(shell.getchannel("A"), Image.new("L", (w, h), 0), win_mask))
    img = Image.alpha_composite(img, shell)

    # Crisp glass specular rims + subtle left red spine refraction bleeding through clear plastic!
    spec = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    spd = ImageDraw.Draw(spec)
    spd.line([(16, 4), (w - 18, 4)], fill=(255, 255, 255, 225), width=3)
    spd.line([(w - 4, 14), (w - 4, h - 14)], fill=(255, 255, 255, 195), width=3)
    spd.rectangle([0, 6, 7, h - 6], fill=(230, 0, 18, 125))
    spd.rectangle([left_rim + 3, top_lip, left_rim + 10, h - bot_rim], fill=(255, 255, 255, 50))
    spec = spec.filter(ImageFilter.GaussianBlur(radius=1.2))
    img = Image.alpha_composite(img, spec)

    # Subtle acetate glass highlight across cover
    glare = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(glare).polygon(
        [(left_rim, top_lip), (int(w * 0.56), top_lip), (int(w * 0.14), h - bot_rim), (left_rim, h - bot_rim)],
        fill=(255, 255, 255, 22),
    )
    glare = glare.filter(ImageFilter.GaussianBlur(radius=5))
    img = Image.alpha_composite(img, glare)

    border = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    bd = ImageDraw.Draw(border)
    bd.rounded_rectangle([1, 1, w - 2, h - 2], radius=outer_r, outline=(255, 255, 255, 185), width=2)
    bd.rounded_rectangle(win_box, radius=3, outline=(20, 30, 48, 85), width=2)
    img = Image.alpha_composite(img, border)

    outer_alpha = Image.composite(img.getchannel("A"), Image.new("L", (w, h), 0), _rounded_mask(w, h, outer_r))
    img.putalpha(outer_alpha)
    img.save(path, "PNG")


def build_n64_bezel(path: Path) -> None:
    """Authentic matte vintage N64 horizontal cardboard edge lighting & tuck-flap seam (178x126 -> 890x630)."""
    w, h = 890, 630
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Subtle matte top highlight and bottom/right paper fold shadow (NO glossy plastic!)
    d.rectangle([0, 0, w - 1, 6], fill=(255, 248, 232, 42))
    d.rectangle([0, 0, 7, h - 1], fill=(255, 248, 232, 34))
    d.rectangle([0, h - 8, w - 1, h - 1], fill=(0, 0, 0, 75))
    d.rectangle([w - 9, 0, w - 1, h - 1], fill=(0, 0, 0, 82))
    # Subtle vertical tuck-flap crease line near right side
    d.line([(w - 14, 12), (w - 14, h - 12)], fill=(255, 245, 225, 36), width=2)
    img = img.filter(ImageFilter.GaussianBlur(radius=1.2))
    img.save(path, "PNG")


def build_switch_tray_fallback(path: Path) -> None:
    """High-resolution procedural orthographic clear Nintendo Switch interior tray."""
    w, h = 600, 960
    img = Image.new("RGB", (w, h), (228, 234, 242))
    d = ImageDraw.Draw(img)

    # Molded translucent outer shell rim
    d.rounded_rectangle([8, 8, w - 9, h - 9], radius=24, fill=(236, 241, 247), outline=(170, 182, 198), width=6)
    d.rounded_rectangle([24, 24, w - 25, h - 25], radius=14, fill=(224, 231, 240), outline=(255, 255, 255), width=3)

    # Molded structural horizontal ribs (authentic Switch interior!)
    for ry in (110, 130, 835):
        d.rounded_rectangle([54, ry, w - 54, ry + 10], radius=5, fill=(208, 217, 229), outline=(248, 251, 255), width=1)

    # Upper manual retainer clips
    d.rounded_rectangle([40, 220, 72, 310], radius=8, fill=(214, 222, 234), outline=(165, 178, 196), width=2)
    d.rounded_rectangle([w - 72, 220, w - 40, 310], radius=8, fill=(214, 222, 234), outline=(165, 178, 196), width=2)

    # Lower-center authentic recessed Switch Game Card snap cradle (21x31mm scaled!)
    cw, ch = 156, 218
    cx, cy = (w - cw) // 2, 535
    # Deep recessed cradle shadow
    d.rounded_rectangle([cx - 14, cy - 14, cx + cw + 14, cy + ch + 14], radius=18, fill=(210, 219, 231), outline=(162, 174, 192), width=3)
    d.rounded_rectangle([cx, cy, cx + cw, cy + ch], radius=10, fill=(192, 203, 218), outline=(138, 152, 172), width=3)
    # Thumb cutout notch at bottom of cradle
    d.pieslice([w // 2 - 36, cy + ch - 26, w // 2 + 36, cy + ch + 38], 0, 180, fill=(176, 189, 206))
    # Side snap-lock ribs
    d.rounded_rectangle([cx - 6, cy + 56, cx + 6, cy + 142], radius=3, fill=(242, 246, 252), outline=(145, 158, 178), width=2)
    d.rounded_rectangle([cx + cw - 6, cy + 56, cx + cw + 6, cy + 142], radius=3, fill=(242, 246, 252), outline=(145, 158, 178), width=2)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
    img.save(path, "JPEG", quality=92)


def build_n64_tray_fallback(path: Path) -> None:
    """High-resolution orthographic white die-cut corrugated N64 cardboard inner tray."""
    w, h = 960, 680
    img = Image.new("RGB", (w, h), (233, 228, 217))
    d = ImageDraw.Draw(img)

    # Corrugated matte fiber lines
    for y in range(0, h, 4):
        shade = 230 if (y // 4) % 2 == 0 else 236
        d.line([(0, y), (w, y)], fill=(shade, shade - 4, shade - 13), width=2)

    # Folded cardboard side walls
    d.rectangle([16, 16, w - 17, h - 17], outline=(182, 174, 158), width=5)
    d.rectangle([16, 16, 130, h - 17], fill=(224, 218, 205), outline=(175, 166, 148), width=3)
    d.rectangle([w - 130, 16, w - 17, h - 17], fill=(224, 218, 205), outline=(175, 166, 148), width=3)

    # Die-cut central N64 cartridge cavity well with soft inner wall shadows
    wx1, wy1, wx2, wy2 = 175, 115, w - 175, h - 115
    d.rounded_rectangle([wx1 - 12, wy1 - 12, wx2 + 12, wy2 + 12], radius=14, fill=(214, 207, 193), outline=(168, 158, 140), width=3)
    d.rounded_rectangle([wx1, wy1, wx2, wy2], radius=10, fill=(196, 189, 174), outline=(150, 141, 124), width=3)
    # Die-cut side finger scoops in the cardboard
    d.ellipse([wx1 - 36, h // 2 - 42, wx1 + 36, h // 2 + 42], fill=(184, 176, 160))
    d.ellipse([wx2 - 36, h // 2 - 42, wx2 + 36, h // 2 + 42], fill=(184, 176, 160))

    img = img.filter(ImageFilter.GaussianBlur(radius=0.6))
    img.save(path, "JPEG", quality=92)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    build_ps4_bezel(OUT_DIR / "ps4_bezel.png")
    build_switch_bezel(OUT_DIR / "switch_bezel.png")
    build_n64_bezel(OUT_DIR / "n64_bezel.png")
    if not (OUT_DIR / "switch_tray.jpg").exists():
        build_switch_tray_fallback(OUT_DIR / "switch_tray.jpg")
    if not (OUT_DIR / "n64_tray.jpg").exists():
        build_n64_tray_fallback(OUT_DIR / "n64_tray.jpg")
    print("Generated overlays in", OUT_DIR)


if __name__ == "__main__":
    main()
