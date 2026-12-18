"""Range les pots de peinture sur les deux étagères du haut de l'armoire, en gamme de couleurs.

Usage (depuis la racine du projet) :
    blender -b "à trier/scène.blend" --python tools/arrange_pots.py -- <dossier_textures> <sortie.blend>
    ex. : blender -b "à trier/scène.blend" --python tools/arrange_pots.py -- sources/textures/pots-etiquettes "à trier/scène_pots.blend"

  - textures : pot_<couleur>.png (créées par tools/recolor_pot.py à partir de « Pot Peinture.png ») ;
  - les pots posés DANS l'armoire sont retirés puis recréés en gamme sur les niveaux du haut ;
    les pots hors de l'armoire (au sol) restent où ils sont et passent sur la texture « rouge » ;
  - chaque couleur = un matériau « Pot_<couleur> » (copie du matériau étiquette, image embarquée) ;
  - le .blend d'origine n'est pas modifié : le résultat est enregistré sous <sortie.blend>.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
TEX_DIR = os.path.abspath(argv[0]) if argv else "sources/textures/pots-etiquettes"
OUT = os.path.abspath(argv[1]) if len(argv) > 1 else None

LABEL_MAT = "Material.005"  # matériau étiquette du pot (image « Pot Peinture.png »)
POT_PREFIX = "Pot Peinture"
# niveaux de l'armoire (repère Blender) : surface des grilles du haut
SHELVES = [
    # (hauteur grille, couleurs de gauche à droite, nb de colonnes min-max, pots empilés max)
    (4.63, ["blanc", "gris", "noir"], (5, 7), 2),
    (5.69, ["rouge", "orange", "jaune", "vert", "bleu", "violet"], (6, 8), 1),
]
FACE_U = 0.5       # point de l'étiquette (coordonnée u) tourné vers l'avant
# rotation : la plupart des pots restent à peu près de face, certains sont franchement tournés
ROTATION = [(0.6, 30), (0.28, 95), (0.12, 180)]  # (probabilité, écart max en degrés)
P_STACK = 0.55     # probabilité d'empiler un 2e pot (si l'étagère le permet)
P_BACK = 0.65      # probabilité d'avoir un pot dans la rangée du fond
P_FRONT_EMPTY = 0.12  # façade vide (on voit le pot du fond)
GAP = 0.06         # écart minimal entre deux colonnes (évite les chevauchements)
SEED = 7           # changer ce nombre = nouvelle disposition

rnd = random.Random(SEED)
cab = bpy.data.objects["Cube001"]
cw = [cab.matrix_world @ Vector(c) for c in cab.bound_box]
X0, X1 = min(v.x for v in cw) + 0.037, max(v.x for v in cw) - 0.037  # intérieur (épaisseur des côtés)
Y0, Y1 = min(v.y for v in cw), max(v.y for v in cw)


def inside_cabinet(o):
    c = sum((o.matrix_world @ Vector(b) for b in o.bound_box), Vector()) / 8
    return X0 < c.x < X1 and Y0 < c.y < Y1


pots = sorted((o for o in bpy.data.objects if o.type == "MESH" and o.name.startswith(POT_PREFIX)), key=lambda o: o.name)
if not pots:
    raise SystemExit("aucun objet « %s » dans la scène" % POT_PREFIX)
template = pots[0]
coll = template.users_collection[0]

# --- matériaux de la gamme
label = bpy.data.materials[LABEL_MAT]
mats = {}
for f in sorted(os.listdir(TEX_DIR)):
    if not (f.startswith("pot_") and f.endswith(".png")):
        continue
    name = f[4:-4]
    img = bpy.data.images.load(os.path.join(TEX_DIR, f), check_existing=False)
    img.name = f"Pot {name}.png"
    img.pack()
    m = bpy.data.materials.get(f"Pot_{name}") or label.copy()
    m.name = f"Pot_{name}"
    for n in m.node_tree.nodes:
        if n.type == "TEX_IMAGE":
            n.image = img
    mats[name] = m
print("gamme :", sorted(mats))


def set_color(o, color):
    for slot in o.material_slots:
        if slot.material and (slot.material == label or slot.material.name.startswith("Pot_")):
            slot.material = mats[color]


# --- géométrie de référence : centre de la base et orientation de l'étiquette (mesh en coordonnées monde)
me = template.data
mw = template.matrix_world
pts = [mw @ v.co for v in me.vertices]
base = Vector(((min(p.x for p in pts) + max(p.x for p in pts)) / 2,
               (min(p.y for p in pts) + max(p.y for p in pts)) / 2,
               min(p.z for p in pts)))
height = max(p.z for p in pts) - base.z
radius = (max(p.x for p in pts) - min(p.x for p in pts)) / 2
uv = me.uv_layers["UVMap"]
best = None
for poly in me.polygons:
    if me.materials[poly.material_index] != label:
        continue
    for li in poly.loop_indices:
        d = abs(uv.data[li].uv[0] - FACE_U)
        if best is None or d < best[0]:
            best = (d, mw @ me.vertices[me.loops[li].vertex_index].co)
face_angle = math.atan2(best[1].y - base.y, best[1].x - base.x)
turn = -math.pi / 2 - face_angle  # tourne ce point vers -Y (l'avant de l'armoire)
print("pot : h=%.3f r=%.3f, rotation de base %.0f°" % (height, radius, math.degrees(turn)))

# --- on retire les pots posés dans l'armoire (les autres restent en place)
for o in pots:
    if o is not template and inside_cabinet(o):
        bpy.data.objects.remove(o, do_unlink=True)
    else:
        set_color(o, "rouge")
template_inside = inside_cabinet(template)
src_mesh = template.data.copy()  # copie propre : le modèle peut être supprimé ensuite


def random_angle():
    r = rnd.random()
    for p, amp in ROTATION:
        if r < p:
            return math.radians(rnd.uniform(-amp, amp))
        r -= p
    return 0.0


def place(color, x, y, z, k):
    me2 = src_mesh.copy()
    # maillage identique pour tous (origine au centre de la base), placement dans la transformation de l'objet
    me2.transform(Matrix.Translation(-base) @ mw)
    o = bpy.data.objects.new(f"{POT_PREFIX} {color} {k:02d}", me2)
    o.matrix_world = Matrix.Translation(Vector((x, y, z))) @ Matrix.Rotation(turn + random_angle(), 4, "Z")
    coll.objects.link(o)
    set_color(o, color)
    return o


rows_y = [Y0 + 0.06 + radius, Y1 - 0.04 - radius]  # façade, fond
k = 0
for z, colors, (cmin, cmax), stack_max in SHELVES:
    # nombre de colonnes par couleur : au moins une chacune, le reste au hasard
    ncols = min(rnd.randint(cmin, cmax), int((X1 - X0 - GAP) // (2 * radius + GAP)))
    counts = [1] * len(colors)
    for _ in range(max(0, ncols - len(colors))):
        counts[rnd.randrange(len(colors))] += 1
    cols = [c for c, n in zip(colors, counts) for _ in range(n)]
    # espacement irrégulier : la place libre est répartie au hasard entre les colonnes
    free = X1 - X0 - len(cols) * 2 * radius - GAP * (len(cols) + 1)
    w = [rnd.random() ** 1.5 for _ in range(len(cols) + 1)]
    x = X0 + GAP
    for i, color in enumerate(cols):
        x += free * w[i] / sum(w)
        cx = x + radius
        x += 2 * radius + GAP
        for r, y in enumerate(rows_y):
            if r == 0 and rnd.random() < P_FRONT_EMPTY:
                continue
            if r == 1 and rnd.random() > P_BACK:
                continue
            push = rnd.uniform(0, 0.14) if r == 0 and rnd.random() < 0.3 else 0  # pot un peu enfoncé
            px, py = cx + rnd.uniform(-0.02, 0.02), y + push + rnd.uniform(-0.03, 0.03)
            levels = 2 if stack_max > 1 and rnd.random() < P_STACK else 1
            for s in range(levels):
                ox, oy = (rnd.uniform(-0.015, 0.015), rnd.uniform(-0.015, 0.015)) if s else (0, 0)
                place(color, px + ox, py + oy, z - 0.005 + s * height, k)
                k += 1
if template_inside:
    bpy.data.objects.remove(template, do_unlink=True)
print("pots placés :", k)

if OUT:
    bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True)
    print("enregistré :", OUT)
