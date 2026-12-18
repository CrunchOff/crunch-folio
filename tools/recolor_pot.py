"""Crée la gamme de couleurs des pots de peinture à partir de la texture d'origine (rouge).

Usage (depuis la racine du projet) :
    python tools/recolor_pot.py "à trier/Pot Peinture.png" sources/textures/pots-etiquettes

Le rouge est remplacé par la teinte cible en gardant les nuances de la peinture
(coulures, taches) ; le blanc de l'étiquette et le noir du texte ne bougent pas.
Pour ajouter ou modifier une couleur : éditer GAMME ci-dessous (ou retoucher les PNG à la main).
"""
import colorsys
import os
import sys
import numpy as np
from PIL import Image

SRC = sys.argv[1]; OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
BASE = np.array([208, 48, 48]) / 255  # rouge dominant de la texture d'origine
GAMME = {
    "blanc":  "#e9e5da", "gris":  "#8b9096", "noir":  "#232325",
    "rouge":  None,      "orange": "#ec7420", "jaune": "#f1c81c",
    "vert":   "#2f9a47", "bleu":  "#2556c4", "violet": "#6b3fae",
}
def hsv(a):
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a.max(-1); mn = a.min(-1); d = mx - mn
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    return s, mx
im = np.asarray(Image.open(SRC).convert("RGB")).astype(float) / 255
s, v = hsv(im)
# « rougeur » : le rouge domine nettement le vert et le bleu
red = (im[..., 0] - np.maximum(im[..., 1], im[..., 2]))
w = np.clip((s - 0.03) / 0.12, 0, 1) * np.clip(red / np.maximum(im[..., 0], 1e-6) / 0.25, 0, 1)
w = w[..., None]
bs, bv = hsv(BASE[None])
for name, hexa in GAMME.items():
    if hexa is None:
        Image.fromarray((im * 255).round().astype(np.uint8)).save(f"{OUT}/pot_{name}.png"); continue
    t = np.array([int(hexa[i:i + 2], 16) for i in (1, 3, 5)]) / 255
    ts, tv = hsv(t[None])
    h_t = colorsys.rgb_to_hsv(*t)[0]
    # nouvelle couleur : teinte cible, saturation et luminosité proportionnelles à l'original
    ns = np.clip(s * (ts / bs), 0, 1)
    nv = v * (tv / bv)
    if ts[0] < 0.15:  # teinte neutre : les écarts de saturation deviennent des écarts de luminosité
        d = (s - bs[0]) * 0.8
        nv = nv * (1 - d) if tv[0] > 0.5 else nv + d * 0.35
    nv = np.clip(nv, 0, 1)
    # hsv → rgb (teinte constante)
    c = nv * ns
    rgb1 = np.array(colorsys.hsv_to_rgb(h_t, 1, 1))  # direction de teinte pure
    col = (nv - c)[..., None] + c[..., None] * rgb1
    out = im * (1 - w) + col * w
    Image.fromarray((np.clip(out, 0, 1) * 255).round().astype(np.uint8)).save(f"{OUT}/pot_{name}.png")
print("ok", list(GAMME))
