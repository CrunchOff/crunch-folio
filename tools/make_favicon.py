"""Génère les favicons du site à partir du petit logo ovale "CRUNCH FOLIO".

Le logo source est blanc sur transparent (invisible sur un onglet clair) :
on le pose sur un carré arrondi sombre, couleur de fond du site.

Usage : python tools/make_favicon.py [image_source.png]
Sorties : site/favicon.ico (16/32/48), site/assets/icons/favicon-32.png,
          site/assets/icons/favicon-192.png, site/assets/icons/apple-touch-icon.png (180)
"""

import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_SRC = ROOT / "à trier" / "écran files" / "PLAY.png"
SITE = ROOT / "site"
ICONS = SITE / "assets" / "icons"
BG = (6, 10, 13, 255)  # #060a0d, fond sombre du site
LOGO_WIDTH = 0.86  # part de la largeur de l'icône occupée par le logo
CORNER = 0.22  # rayon des coins, en part de la taille


def load_logo(src: Path) -> Image.Image:
    im = Image.open(src).convert("RGBA")
    bbox = im.getchannel("A").getbbox()
    if bbox is None:
        sys.exit(f"Image entièrement transparente : {src}")
    return im.crop(bbox)


def render(logo: Image.Image, size: int) -> Image.Image:
    # Travail en 4x puis réduction : bords plus propres aux petites tailles.
    big = size * 4
    icon = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    mask = Image.new("L", (big, big), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, big - 1, big - 1), radius=int(big * CORNER), fill=255)
    icon.paste(Image.new("RGBA", (big, big), BG), mask=mask)
    w = int(big * LOGO_WIDTH)
    h = round(logo.height * w / logo.width)
    scaled = logo.resize((w, h), Image.LANCZOS)
    icon.alpha_composite(scaled, ((big - w) // 2, (big - h) // 2))
    return icon.resize((size, size), Image.LANCZOS)


def main() -> None:
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC
    if not src.is_file():
        sys.exit(f"Source introuvable : {src}")
    logo = load_logo(src)
    ICONS.mkdir(parents=True, exist_ok=True)
    render(logo, 32).save(ICONS / "favicon-32.png", optimize=True)
    render(logo, 192).save(ICONS / "favicon-192.png", optimize=True)
    render(logo, 180).save(ICONS / "apple-touch-icon.png", optimize=True)
    render(logo, 48).save(SITE / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
    test_icons = ROOT / "site-test" / "assets" / "icons"
    test_icons.mkdir(parents=True, exist_ok=True)
    for f in ICONS.iterdir():
        shutil.copy2(f, test_icons / f.name)
    shutil.copy2(SITE / "favicon.ico", ROOT / "site-test" / "favicon.ico")
    print(f"Favicons générés depuis {src.name} ({logo.width}x{logo.height} px)")


if __name__ == "__main__":
    main()
