#!/usr/bin/env python3
"""Régénère les assets web (site/assets/) à partir des fichiers de travail (sources/).

Usage (depuis la racine du projet) :
    python tools/optimize_assets.py

Ce que fait le script :
  - étiquettes des bombes : PNG 2048 px -> WebP 1024 px (≈ 10x plus léger) ;
  - textures "tampon" : PNG HD -> WebP niveaux de gris, 1600 px max ;
  - spray.glb : retire la texture embarquée (3,4 Mo) qui n'est jamais affichée,
    puisque scene.js remplace l'étiquette par celle de chaque bombe ;
  - armoire : copie de l'export Blender "armoire texture.glb" (1 travée + étiquette).

Dépendance : Pillow (pip install pillow).
Après un nouvel export Blender ou une retouche d'étiquette, relancer simplement le script.
"""
import io
import sys
from pathlib import Path

from PIL import Image

from glb_io import copy_atomic, read_glb, write_atomic, write_glb

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "sources"
OUT = ROOT / "site" / "assets"

# fichier source -> nom web (doit correspondre à TEX dans site/src/config.js)
LABELS = {
    "Spraypaper HOME DECO RED.png": "home-deco-red",
    "HOMEDECO Blue.png": "home-deco-blue",
    "Spraypaper HOME DECO GREEN.png": "home-deco-green",
    "Yellow.png": "yellow",
    "Pink.png": "pink",
    "Bordeau.png": "bordeaux",
    "Gris.png": "gris",
    "GOLD.png": "gold",
    "Spraypaper texture.png": "racktona",
    "Spraypaper texture CHROME.png": "spectral-chrome",
    "Spraypaper texture WHITE.png": "racktona-white",
}
LABEL_SIZE = 1024
STAMP_MAX = 1600


def save_webp(im, dst, **kw):
    """Encode en mémoire puis écrit d'un coup : pas de fichier à moitié écrit dans site/."""
    buf = io.BytesIO()
    im.save(buf, "WEBP", **kw)
    write_atomic(dst, buf.getvalue())


def check_inputs():
    """Vérifie toutes les sources AVANT d'écrire quoi que ce soit dans site/."""
    missing = [SRC / "textures" / "etiquettes-bombes" / n for n in LABELS]
    missing += [SRC / "exports-glb" / "spray.glb", SRC / "exports-glb" / "armoire texture.glb"]
    missing = [p for p in missing if not p.exists()]
    if not any((SRC / "textures" / "tampons").glob("*.png")):
        missing.append(SRC / "textures" / "tampons" / "*.png")
    if missing:
        sys.exit("Sources introuvables, rien n'a été modifié :\n  " + "\n  ".join(str(p.relative_to(ROOT)) for p in missing))


def build_labels():
    out = OUT / "textures" / "labels"
    out.mkdir(parents=True, exist_ok=True)
    for src_name, web_name in LABELS.items():
        im = Image.open(SRC / "textures" / "etiquettes-bombes" / src_name)
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
        if im.mode == "RGBA" and im.getextrema()[3][0] == 255:
            im = im.convert("RGB")  # alpha inutile
        im = im.resize((LABEL_SIZE, LABEL_SIZE), Image.LANCZOS)
        dst = out / f"{web_name}.webp"
        save_webp(im, dst, quality=88, method=6)
        print(f"  label  {dst.relative_to(ROOT)}  {dst.stat().st_size // 1024} Ko")


def build_stamps():
    out = OUT / "textures" / "stamps"
    out.mkdir(parents=True, exist_ok=True)
    for src in sorted((SRC / "textures" / "tampons").glob("*.png")):
        im = Image.open(src).convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        im = Image.alpha_composite(bg, im).convert("L")
        im.thumbnail((STAMP_MAX, STAMP_MAX), Image.LANCZOS)
        dst = out / f"{src.stem}.webp"
        save_webp(im, dst, quality=82, method=6)
        print(f"  stamp  {dst.relative_to(ROOT)}  {dst.stat().st_size // 1024} Ko")


def strip_textures(gltf, binc):
    """Retire images/textures/samplers et les bufferViews qui ne servaient qu'aux images."""
    image_views = {img["bufferView"] for img in gltf.get("images", []) if "bufferView" in img}
    for key in ("images", "textures", "samplers"):
        gltf.pop(key, None)
    for mat in gltf.get("materials", []):
        pbr = mat.get("pbrMetallicRoughness", {})
        pbr.pop("baseColorTexture", None)
        pbr.pop("metallicRoughnessTexture", None)
        for k in ("normalTexture", "occlusionTexture", "emissiveTexture"):
            mat.pop(k, None)
    views, remap, newbin = [], {}, bytearray()
    for i, bv in enumerate(gltf.get("bufferViews", [])):
        if i in image_views:
            continue
        start = bv.get("byteOffset", 0)
        chunk = binc[start : start + bv["byteLength"]]
        newbin += b"\0" * (-len(newbin) % 4)
        bv = dict(bv, byteOffset=len(newbin))
        newbin += chunk
        remap[i] = len(views)
        views.append(bv)
    gltf["bufferViews"] = views
    for acc in gltf.get("accessors", []):
        if "bufferView" in acc:
            acc["bufferView"] = remap[acc["bufferView"]]
    gltf["buffers"] = [{"byteLength": len(newbin)}]
    return gltf, bytes(newbin)


def build_models():
    out = OUT / "models"
    out.mkdir(parents=True, exist_ok=True)
    gltf, binc = read_glb(SRC / "exports-glb" / "spray.glb")
    gltf, binc = strip_textures(gltf, binc)
    write_glb(out / "spray.glb", gltf, binc)
    copy_atomic(SRC / "exports-glb" / "armoire texture.glb", out / "armoire.glb")
    for f in ("spray.glb", "armoire.glb"):
        print(f"  model  site/assets/models/{f}  {(out / f).stat().st_size // 1024} Ko")


if __name__ == "__main__":
    check_inputs()
    print("Étiquettes…"); build_labels()
    print("Tampons…"); build_stamps()
    print("Modèles…"); build_models()
    print("OK")
