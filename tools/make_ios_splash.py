"""Regenerate the iOS launch splash: the app icon centred on Japanese Ink paper."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "apps/ios/ios/App/App/Assets.xcassets"
ICON = ASSETS / "AppIcon.appiconset/AppIcon-512@2x.png"
SPLASH_DIR = ASSETS / "Splash.imageset"
PAPER = (0xF2, 0xEB, 0xDB)
CANVAS = 2732
TILE = 386
ORIGIN = (CANVAS - TILE) // 2

icon = Image.open(ICON).convert("RGB").resize((TILE, TILE), Image.LANCZOS)
splash = Image.new("RGB", (CANVAS, CANVAS), PAPER)
splash.paste(icon, (ORIGIN, ORIGIN))
for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
    splash.save(SPLASH_DIR / name, optimize=True)
