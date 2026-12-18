#!/usr/bin/env python3
"""Remplace les textures de decor.glb par des images retouchées, sans refaire le bake.

Usage (depuis la racine du projet) :
    python tools/replace_decor_texture.py         → site-test et site
    python tools/replace_decor_texture.py --test  → site-test seulement

Prend dans sources/textures/decor/ :
    decor_bake.png   → atlas du décor (sol, murs, carreaux)
    objets_bake.png  → atlas des objets (cartons, télé)
    pots/pot_<couleur>.png → texture de chaque couleur de pot (dépliage : pots/pot_uv_layout.png)
Les images doivent garder le même cadrage (même dépliage UV, voir *_uv_layout.png).
Le script les réduit à 3072 px max (MAX_SIZE), les encode en WebP (qualité 90), les remplace dans sources/exports-glb/decor.glb,
puis copie le résultat dans site-test/assets/models/ et site/assets/models/ s'ils existent.
Dépendance : Pillow (pip install pillow).
"""
import io
import sys
from pathlib import Path

from PIL import Image

from glb_io import backup, copy_atomic, read_glb, write_glb

ROOT = Path(__file__).resolve().parent.parent
TEX_DIR = ROOT / "sources" / "textures" / "decor"
GLB = ROOT / "sources" / "exports-glb" / "decor.glb"
TARGETS = [ROOT / "site-test" / "assets" / "models", ROOT / "site" / "assets" / "models"]
# Côté le plus long des textures embarquées. En 4096, les deux atlas prenaient ~180 Mo de
# mémoire graphique (risque de plantage sur téléphone) ; 2048 rendait le béton trop flou.
# 3072 : ~100 Mo, rendu quasi identique à 4096 (validé à l'oeil le 18/12/2026).
MAX_SIZE = 3072


def main():
    gltf, binc = read_glb(GLB)
    replacements = {}  # index de bufferView → nouvelles données
    for image in gltf["images"]:
        name = image.get("name")
        if not name or "bufferView" not in image:
            print(f"  (ignorée) image sans nom ou externe : {image}")
            continue
        src = TEX_DIR / f"{name}.png"
        if not src.exists():
            src = TEX_DIR / "pots" / src.name
        if not src.exists():
            print(f"  (inchangée) {name} : {src.name} introuvable")
            continue
        img = Image.open(src).convert("RGB")
        if max(img.size) > MAX_SIZE:
            img.thumbnail((MAX_SIZE, MAX_SIZE), Image.LANCZOS)
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=90, method=6)
        replacements[image["bufferView"]] = buf.getvalue()
        image["mimeType"] = "image/webp"
        print(f"  {name} : {img.size[0]}×{img.size[1]} ({len(buf.getvalue()) // 1024} Ko)")

    if not replacements:
        sys.exit("Aucune texture remplacée (noms d'images introuvables dans sources/textures/decor/) : rien n'est écrit.")

    new_bin = bytearray()
    for i, bv in enumerate(gltf["bufferViews"]):
        start = bv.get("byteOffset", 0)
        chunk = replacements.get(i, binc[start : start + bv["byteLength"]])
        new_bin += b"\0" * (-len(new_bin) % 4)
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(chunk)
        new_bin += chunk
    gltf["buffers"][0]["byteLength"] = len(new_bin)
    bak = backup(GLB)  # seule copie de l'export Blender (~20 min de bake) : on garde l'ancienne
    write_glb(GLB, gltf, bytes(new_bin))
    if bak:
        print(f"  ancienne version gardée : {bak.relative_to(ROOT)}")
    print(f"{GLB.relative_to(ROOT)} mis à jour ({GLB.stat().st_size // 1024} Ko)")
    targets = TARGETS[:1] if "--test" in sys.argv[1:] else TARGETS
    for d in targets:
        if d.is_dir():
            copy_atomic(GLB, d / "decor.glb")
            print(f"  copié dans {d.relative_to(ROOT)}/decor.glb")


if __name__ == "__main__":
    main()
