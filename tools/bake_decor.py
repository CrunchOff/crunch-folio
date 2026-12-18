"""Cuit les textures du décor et exporte decor.glb pour le site.

Usage (depuis la racine du projet, Blender 4.x/5.x en ligne de commande) :
    blender -b "à trier/scène.blend" --python tools/bake_decor.py -- [taille_décor] [taille_objets] [échantillons]
    ex. : blender -b "à trier/scène.blend" --python tools/bake_decor.py -- 4096 4096 2      (~20 min)
    4e argument facultatif : taille des textures de pots (1024 par défaut).
    Ajouter « reuse » pour réutiliser les textures déjà cuites (aucun bake, ~1 min) : valable tant
    que les objets n'ont changé que de place (le dépliage UV est recalculé à l'identique).
    ex. : blender -b "à trier/scène_pots.blend" --python tools/bake_decor.py -- 4096 4096 2 1024 reuse

Ce que fait le script (le .blend d'origine n'est jamais modifié) :
  1. sépare l'écran de la télé (faces du matériau "Material.006") en un objet "TV_Ecran"
     et lui recalcule des UV 0..1 à plat, image à l'endroit (la vidéo s'y affiche) ;
  2. cuit la couleur (Cycles, Diffuse > Color, sans lumière) dans deux atlas :
       - décor  (objets "Plane…" : sol, murs, carreaux)  → sources/textures/decor/decor_bake.png
       - objets (cartons, télé…)                        → sources/textures/decor/objets_bake.png
     et les pots de peinture à part : une texture par couleur (matériau "Pot_<couleur>",
     voir tools/arrange_pots.py)                        → sources/textures/decor/pots/pot_<couleur>.png
     sans toucher aux "UVMap" d'origine (les nœuds Texture Coordinate continuent de les lire) ;
  3. fusionne le décor en "Decor_Sol" ; garde chaque objet séparé ("Objet_…") : le site lit
     leurs boîtes pour ne pas poser de bombes à leur place ;
  4. recale tout sur le repère du site (référence "Cube001" de la collection "Armoir") ;
  5. exporte sources/exports-glb/decor.glb (textures WebP qualité 90).
Les textures écrasées sont d'abord copiées dans sources/textures/decor/_sauvegardes/ (copie datée).
Ensuite : python tools/replace_decor_texture.py --test (réduit les textures à 3072 px pour le web
et copie decor.glb dans site-test/ ; sans --test, aussi dans site/).
Les objets masqués et la collection "Armoir" sont ignorés.
"""
import os
import shutil
import sys
import time

import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
REUSE = "reuse" in argv
argv = [a for a in argv if a != "reuse"]
SIZE_ENV = int(argv[0]) if len(argv) > 0 else 4096
SIZE_PROPS = int(argv[1]) if len(argv) > 1 else 4096
SAMPLES = int(argv[2]) if len(argv) > 2 else 2
SIZE_POT = int(argv[3]) if len(argv) > 3 else 1024
POT_PREFIX = 'Pot Peinture'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX_DIR = os.path.join(ROOT, "sources", "textures", "decor")
GLB = os.path.join(ROOT, "sources", "exports-glb", "decor.glb")
os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(os.path.dirname(GLB), exist_ok=True)
scene = bpy.context.scene
armoir = bpy.data.collections.get('Armoir')
SITE_MIN = Vector((-1.8333, -0.6228, -3.2083))
SCREEN_MAT = 'Material.006'
BACKUP_DIR = os.path.join(TEX_DIR, "_sauvegardes")
STAMP = time.strftime("%Y%m%d-%H%M%S")

def backup(path):
    """Garde une copie datée d'une texture avant de l'écraser (elles sont souvent retouchées à la main,
    et sources/ n'est pas versionné)."""
    if os.path.exists(path):
        os.makedirs(BACKUP_DIR, exist_ok=True)
        stem, ext = os.path.splitext(os.path.basename(path))
        dst = os.path.join(BACKUP_DIR, f"{stem}-{STAMP}{ext}")
        shutil.copy2(path, dst)
        print("sauvegarde :", dst)

def visible_meshes():
    return [o for o in bpy.data.objects if o.type == 'MESH' and o.visible_get()
            and not (armoir and o.name in armoir.all_objects) and o.data.materials and any(o.data.materials)]

# --- 1. écran de la télé : faces du matériau écran → objet séparé "TV_Ecran"
tv = bpy.data.objects['TV']
tv.data = tv.data.copy()
bpy.ops.object.select_all(action='DESELECT'); tv.select_set(True); bpy.context.view_layer.objects.active = tv
idx = [i for i, m in enumerate(tv.data.materials) if m and m.name == SCREEN_MAT][0]
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT')
tv.active_material_index = idx; bpy.ops.object.material_slot_select()
bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
screen = [o for o in bpy.context.selected_objects if o != tv][0]
screen.name = 'TV_Ecran'; screen.data.name = 'TV_Ecran'
# retire le slot vide de la coque
for i, m in reversed(list(enumerate(tv.data.materials))):
    if m and m.name == SCREEN_MAT and not any(p.material_index == i for p in tv.data.polygons):
        tv.data.materials.pop(index=i)

# UV de l'écran : projection plane (u = horizontale de l'écran, v = verticale), 0..1
me = screen.data; mw = screen.matrix_world
n = sum((mw.to_3x3() @ p.normal * p.area for p in me.polygons), Vector()).normalized()
up = Vector((0, 0, 1))
right = up.cross(n).normalized()  # vu de face (depuis +n), la droite de l'écran
up = (up - n * up.dot(n)).normalized()
pts = [(mw @ v.co) for v in me.vertices]
us = [p.dot(right) for p in pts]; vs = [p.dot(up) for p in pts]
u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
for l in list(me.uv_layers)[1:]: me.uv_layers.remove(l)
uvl = me.uv_layers[0]
for loop in me.loops:
    p = mw @ me.vertices[loop.vertex_index].co
    uvl.data[loop.index].uv = ((p.dot(right) - u0) / (u1 - u0), (p.dot(up) - v0) / (v1 - v0))
print("écran : %.3f x %.3f m (ratio %.3f)" % (u1 - u0, v1 - v0, (u1 - u0) / (v1 - v0)))

# --- 2. groupes à cuire
objs = [o for o in visible_meshes() if o != screen]
env = [o for o in objs if o.name.startswith('Plane')]
props = [o for o in objs if not o.name.startswith('Plane')]
pots = [o for o in props if o.name.startswith(POT_PREFIX)]
props = [o for o in props if o not in pots]
print("décor:", len(env), "objets:", [o.name for o in props], "pots:", len(pots))
for o in env + props + pots:
    o.data = o.data.copy()

scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = SAMPLES

def bake_group(group, size, name):
    for o in group:
        me = o.data
        render_uv = me.uv_layers.get('UVMap') or me.uv_layers[0]
        bake_uv = me.uv_layers.new(name='BakeUV')
        me.uv_layers.active = bake_uv
        for l in me.uv_layers: l.active_render = (l == render_uv)
    bpy.ops.object.select_all(action='DESELECT')
    for o in group: o.select_set(True)
    bpy.context.view_layer.objects.active = group[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.002, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=0.002)
    bpy.ops.object.mode_set(mode='OBJECT')
    path = os.path.join(TEX_DIR, name + '.png')
    if REUSE and os.path.exists(path):
        img = bpy.data.images.load(path); img.name = name
        print(f"{name} : texture existante réutilisée")
        return img
    img = bpy.data.images.new(name, size, size, alpha=False)
    for m in {m for o in group for m in o.data.materials if m}:
        nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; m.node_tree.nodes.active = nd
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=8, use_clear=True, target='IMAGE_TEXTURES')
    print(f"bake {name} {size}px : {time.time() - t:.0f}s")
    backup(path)
    img.filepath_raw = path; img.file_format = 'PNG'; img.save()
    return img

img_env = bake_group(env, SIZE_ENV, 'decor_bake')
img_props = bake_group(props, SIZE_PROPS, 'objets_bake')

# --- pots : même maillage pour tous → un seul dépliage, puis une cuisson par couleur
def pot_color(o):
    for m in o.data.materials:
        if m and m.name.startswith('Pot_'): return m.name[4:]
    return 'origine'

pot_imgs = {}
if pots:
    POT_DIR = os.path.join(TEX_DIR, 'pots'); os.makedirs(POT_DIR, exist_ok=True)
    ref_pot = pots[0]; n_loops = len(ref_pot.data.loops)
    for o in pots:
        if len(o.data.loops) != n_loops: raise SystemExit(f"{o.name} : maillage différent du pot de référence")
        me = o.data
        render_uv = me.uv_layers.get('UVMap') or me.uv_layers[0]
        me.uv_layers.new(name='BakeUV')
        me.uv_layers.active = me.uv_layers['BakeUV']
        for l in me.uv_layers: l.active_render = (l == render_uv)
    bpy.ops.object.select_all(action='DESELECT'); ref_pot.select_set(True); bpy.context.view_layer.objects.active = ref_pot
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.004, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, margin=0.004)
    bpy.ops.object.mode_set(mode='OBJECT')
    coords = [0.0] * (n_loops * 2); ref_pot.data.uv_layers['BakeUV'].data.foreach_get('uv', coords)
    for o in pots[1:]: o.data.uv_layers['BakeUV'].data.foreach_set('uv', coords)
    groups = {}
    for o in pots: groups.setdefault(pot_color(o), []).append(o)
    for color, group in sorted(groups.items()):
        path = os.path.join(POT_DIR, 'pot_' + color + '.png')
        if REUSE and os.path.exists(path):
            img = bpy.data.images.load(path); img.name = 'pot_' + color
            pot_imgs[color] = img
            continue
        img = bpy.data.images.new('pot_' + color, SIZE_POT, SIZE_POT, alpha=False)
        for m in {m for m in group[0].data.materials if m}:
            nd = m.node_tree.nodes.new('ShaderNodeTexImage'); nd.image = img; m.node_tree.nodes.active = nd
        bpy.ops.object.select_all(action='DESELECT'); group[0].select_set(True); bpy.context.view_layer.objects.active = group[0]
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'COLOR'}, margin=8, use_clear=True, target='IMAGE_TEXTURES')
        backup(path)
        img.filepath_raw = path; img.file_format = 'PNG'; img.save()
        pot_imgs[color] = img
    print("pots cuits :", {c: len(g) for c, g in groups.items()})

# --- 3. préparation de l'export
ref = bpy.data.objects['Cube001']
ref_min = Vector([min((ref.matrix_world @ Vector(c))[i] for c in ref.bound_box) for i in range(3)])
delta = SITE_MIN - ref_min
print("recalage :", tuple(round(v, 4) for v in delta))

def baked_material(name, img):
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    b = mat.node_tree.nodes['Principled BSDF']; t = mat.node_tree.nodes.new('ShaderNodeTexImage'); t.image = img
    mat.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.85; b.inputs['Metallic'].default_value = 0.0
    return mat

def finalize(o, mat, keep_uv='BakeUV'):
    me = o.data
    for l in list(me.uv_layers):
        if l.name != keep_uv: me.uv_layers.remove(l)
    me.uv_layers[0].name = 'UVMap'
    me.materials.clear(); me.materials.append(mat)
    for p in me.polygons: p.material_index = 0

export = env + props + pots + [screen]
bpy.ops.object.select_all(action='DESELECT')
for o in export: o.select_set(True)
bpy.context.view_layer.objects.active = env[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

mat_env = baked_material('Decor', img_env); mat_props = baked_material('Objets', img_props)
for o in env + props: finalize(o, mat_props if o in props else mat_env)
pot_mats = {c: baked_material('Pot_' + c, img) for c, img in pot_imgs.items()}
for o in pots: finalize(o, pot_mats[pot_color(o)])
props = props + pots
mat_scr = bpy.data.materials.new('Ecran'); mat_scr.use_nodes = True
mat_scr.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.02, 0.02, 0.02, 1)
screen.data.materials.clear(); screen.data.materials.append(mat_scr)

# sol + murs + carreaux → un seul objet ; les objets restent séparés (le site lit leurs boîtes englobantes)
bpy.ops.object.select_all(action='DESELECT')
for o in env: o.select_set(True)
bpy.context.view_layer.objects.active = env[0]
bpy.ops.object.join()
floor = bpy.context.view_layer.objects.active; floor.name = floor.data.name = 'Decor_Sol'
for o in props:
    base = o.name.split('.')[0].replace(' ', '_')
    o.name = o.data.name = f"Objet_{base}_{o.name.split('.')[-1]}" if '.' in o.name else f"Objet_{base}"
for o in [floor, screen] + props:
    o.data.transform(Matrix.Translation(delta)); o.data.update()

bpy.ops.object.select_all(action='DESELECT')
for o in [floor, screen] + props: o.select_set(True)
if os.path.exists(GLB):
    shutil.copy2(GLB, GLB + ".bak")  # export précédent gardé en decor.glb.bak
bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=True,
                          export_image_format='WEBP', export_image_quality=90, export_yup=True, export_apply=True)
print("exporté :", GLB, sorted(o.name for o in [floor, screen] + props))
