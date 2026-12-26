#!/usr/bin/env python3
"""
Generates all iOS, Android, and store artwork assets from high-res source images:
- assets/icon-1024.png (1024x1024 RGB PNG, no alpha — Apple App Store)
- assets/icon-adaptive-foreground.png (1024x1024 padded for Android 66% safe zone)
- assets/splash-2732.png (2732x2732 branded splash)
- assets/play-feature-graphic-1024x500.png (1024x500 Google Play Feature Graphic)
- All Android mipmap-* icons, ic_launcher_background.xml, and drawable*/splash.png
- All iOS AppIcon.appiconset and Splash.imageset files
"""
import math
import os
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)


def sample_corner_color(img: Image.Image) -> tuple[int, int, int]:
    rgb = img.convert("RGB")
    w, h = rgb.size
    pts = [(4, 4), (w - 5, 4), (4, h - 5), (w - 5, h - 5)]
    vals = [rgb.getpixel(p) for p in pts]
    return tuple(round(sum(c[i] for c in vals) / len(vals)) for i in range(3))


def make_adaptive_foreground(icon_1024: Image.Image, bg_rgb: tuple[int, int, int]) -> Image.Image:
    """Scale icon into Android's 66% adaptive safe zone with feathered edge blending into bg_rgb."""
    size = 1024
    # 68% keeps the cave + pink/cyan crystals comfortably inside the 66% circular mask
    inner = int(size * 0.68)
    scaled = icon_1024.convert("RGBA").resize((inner, inner), Image.Resampling.LANCZOS)

    # Create radial feather mask so the scaled square blends invisibly into the solid adaptive bg
    mask = Image.new("L", (inner, inner), 0)
    draw = ImageDraw.Draw(mask)
    pad = int(inner * 0.04)
    draw.rounded_rectangle([pad, pad, inner - pad, inner - pad], radius=int(inner * 0.18), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(radius=18))

    canvas = Image.new("RGBA", (size, size), (*bg_rgb, 0))
    offset = (size - inner) // 2
    canvas.paste(scaled, (offset, offset), mask)
    return canvas


def make_round_icon(icon_1024: Image.Image, bg_rgb: tuple[int, int, int], out_size: int) -> Image.Image:
    """Circular legacy launcher icon with safe padding so crystals aren't clipped."""
    base = Image.new("RGBA", (1024, 1024), (*bg_rgb, 255))
    fg = make_adaptive_foreground(icon_1024, bg_rgb)
    # Slightly larger fill for round icon (82%) since there's no extra adaptive bleed crop
    inner = int(1024 * 0.84)
    scaled = icon_1024.convert("RGBA").resize((inner, inner), Image.Resampling.LANCZOS)
    feather = Image.new("L", (inner, inner), 0)
    ImageDraw.Draw(feather).rounded_rectangle([12, 12, inner - 12, inner - 12], radius=140, fill=255)
    feather = feather.filter(ImageFilter.GaussianBlur(radius=14))
    off = (1024 - inner) // 2
    base.paste(scaled, (off, off), feather)

    circle_mask = Image.new("L", (1024, 1024), 0)
    ImageDraw.Draw(circle_mask).ellipse([16, 16, 1008, 1008], fill=255)
    out = Image.new("RGBA", (1024, 1024), (0, 0, 0, 0))
    out.paste(base, (0, 0), circle_mask)
    return out.resize((out_size, out_size), Image.Resampling.LANCZOS)


def make_splash(icon_1024: Image.Image, bg_rgb: tuple[int, int, int], width: int, height: int) -> Image.Image:
    """Create a branded splash screen with centered cave icon on seamless indigo background."""
    canvas = Image.new("RGB", (width, height), bg_rgb)
    short_side = min(width, height)
    emblem_size = max(140, int(short_side * 0.44))
    emblem = icon_1024.convert("RGBA").resize((emblem_size, emblem_size), Image.Resampling.LANCZOS)

    # Feather edges of the square emblem so it melts cleanly into bg_rgb
    mask = Image.new("L", (emblem_size, emblem_size), 0)
    pad = max(4, int(emblem_size * 0.04))
    ImageDraw.Draw(mask).rounded_rectangle(
        [pad, pad, emblem_size - pad, emblem_size - pad],
        radius=int(emblem_size * 0.16),
        fill=255,
    )
    mask = mask.filter(ImageFilter.GaussianBlur(radius=max(4, emblem_size // 42)))
    x = (width - emblem_size) // 2
    y = (height - emblem_size) // 2
    canvas.paste(emblem, (x, y), mask)
    return canvas


def crop_cover(img: Image.Image, target_w: int, target_h: int) -> Image.Image:
    src = img.convert("RGB")
    sw, sh = src.size
    scale = max(target_w / sw, target_h / sh)
    nw, nh = round(sw * scale), round(sh * scale)
    resized = src.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - target_w) // 2
    top = (nh - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def main():
    if len(sys.argv) < 3:
        print("Usage: generate-native-assets.py <hd_icon_path> <feature_banner_path>")
        sys.exit(1)

    hd_icon_path = Path(sys.argv[1])
    banner_path = Path(sys.argv[2])

    icon_src = Image.open(hd_icon_path).convert("RGB")
    icon_1024 = icon_src.resize((1024, 1024), Image.Resampling.LANCZOS)
    bg_rgb = sample_corner_color(icon_1024)
    bg_hex = "#{:02X}{:02X}{:02X}".format(*bg_rgb)
    print(f"Sampled icon background color: {bg_hex}")

    # 1. Master store & source assets
    icon_1024.save(ASSETS / "icon-1024.png", "PNG", optimize=True)
    adaptive_fg = make_adaptive_foreground(icon_1024, bg_rgb)
    adaptive_fg.save(ASSETS / "icon-adaptive-foreground.png", "PNG", optimize=True)

    splash_2732 = make_splash(icon_1024, bg_rgb, 2732, 2732)
    splash_2732.save(ASSETS / "splash-2732.png", "PNG", optimize=True)

    banner_src = Image.open(banner_path)
    feature_graphic = crop_cover(banner_src, 1024, 500)
    feature_graphic.save(ASSETS / "play-feature-graphic-1024x500.png", "PNG", optimize=True)

    # 2. iOS Assets.xcassets
    ios_icon = ROOT / "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
    icon_1024.save(ios_icon, "PNG", optimize=True)

    ios_splash_dir = ROOT / "ios/App/App/Assets.xcassets/Splash.imageset"
    for name in ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]:
        splash_2732.save(ios_splash_dir / name, "PNG", optimize=True)

    # 3. Android mipmap icons + adaptive background
    android_res = ROOT / "android/app/src/main/res"
    (android_res / "values/ic_launcher_background.xml").write_text(
        f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{bg_hex}</color>\n</resources>\n',
        encoding="utf-8",
    )

    densities = {
        "mdpi": (48, 108),
        "hdpi": (72, 162),
        "xhdpi": (96, 216),
        "xxhdpi": (144, 324),
        "xxxhdpi": (192, 432),
    }
    for density, (legacy_px, fg_px) in densities.items():
        d = android_res / f"mipmap-{density}"
        d.mkdir(parents=True, exist_ok=True)
        icon_1024.resize((legacy_px, legacy_px), Image.Resampling.LANCZOS).save(
            d / "ic_launcher.png", "PNG", optimize=True
        )
        make_round_icon(icon_1024, bg_rgb, legacy_px).save(
            d / "ic_launcher_round.png", "PNG", optimize=True
        )
        adaptive_fg.resize((fg_px, fg_px), Image.Resampling.LANCZOS).save(
            d / "ic_launcher_foreground.png", "PNG", optimize=True
        )

    # 4. Android splash screens (preserve exact existing Capacitor dimensions)
    for splash_file in sorted(android_res.glob("drawable*/splash.png")):
        with Image.open(splash_file) as existing:
            w, h = existing.size
        make_splash(icon_1024, bg_rgb, w, h).save(splash_file, "PNG", optimize=True)

    print("All iOS, Android, and store assets generated successfully!")


if __name__ == "__main__":
    main()
