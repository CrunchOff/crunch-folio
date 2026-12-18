// Décor de la scène : sol, murs et objets modélisés dans Blender
// (decor.glb, textures cuites, voir tools/bake_decor.py), plus une ombre de
// contact peinte sous l'armoire. Réglages : DECOR (config.js).
//
// Contenu attendu de decor.glb (déjà dans le repère du site) :
//   Decor_Sol   sol + carrelage + murs (un seul objet, séparé ici en sol / murs)
//   Objet_*     cartons, pots, télé… (séparés : le rayon évite leur place)
//   TV_Ecran    écran de la télé, texturé par la vidéo (voir screen.js)

import * as THREE from "three";

const PINK = "#e95ef3";

/** Groupe de luminosité (BRIGHTNESS) d'un objet de decor.glb, d'après son nom. */
function lightGroupOf(name) {
  if (name.startsWith("Objet_Pot")) return "pots";
  if (name.startsWith("Objet_Carton")) return "cartons";
  if (name.startsWith("Objet_TV")) return "tele";
  if (name.startsWith("Objet_")) return "objets";
  return "sol";
}

/**
 * Sépare les triangles de Decor_Sol en deux groupes de matériaux : 0 = sol
 * (tout ce qui reste à hauteur du sol), 1 = murs (ce qui monte au-dessus).
 * Renvoie false s'il n'y a pas de mur (un seul matériau suffit alors).
 */
function splitFloorWalls(geo) {
  const pos = geo.attributes.position;
  const idx = geo.index ? Array.from(geo.index.array) : [...Array(pos.count).keys()];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const tops = [];
  const maxY = [];
  for (let t = 0; t < idx.length; t += 3) {
    a.fromBufferAttribute(pos, idx[t]);
    b.fromBufferAttribute(pos, idx[t + 1]);
    c.fromBufferAttribute(pos, idx[t + 2]);
    const y = Math.max(a.y, b.y, c.y);
    maxY.push(y);
    const n = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize();
    if (n.y > 0.7) tops.push(y); // faces tournées vers le haut : le dessus du sol
  }
  if (!tops.length) return false;
  tops.sort((u, v) => u - v);
  const limit = tops[Math.floor(tops.length / 2)] + 0.3; // 30 cm au-dessus du sol
  const floor = [];
  const walls = [];
  maxY.forEach((y, i) => (y > limit ? walls : floor).push(idx[3 * i], idx[3 * i + 1], idx[3 * i + 2]));
  if (!walls.length) return false;
  geo.setIndex([...floor, ...walls]);
  geo.clearGroups();
  geo.addGroup(0, floor.length, 0);
  geo.addGroup(floor.length, walls.length, 1);
  return true;
}

/** Ombre douce rectangulaire (canvas flouté), posée au sol sous l'armoire. */
function contactShadow(box) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  ctx.filter = "blur(10px)";
  ctx.fillStyle = "rgba(6,10,13,0.42)";
  ctx.fillRect(18, 18, 92, 92);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(box.max.x - box.min.x + 0.7, box.max.z - box.min.z + 0.6),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, box.min.y + 0.004, 0);
  m.renderOrder = 1;
  return m;
}

/**
 * Ajoute le décor à la scène. Renvoie { root, screenMesh } ; screenMesh est
 * l'écran de la télé (null si decor.glb n'en a pas).
 */
export function buildDecor({ scene, box, gradientMap, cfg, gltf, maxAnisotropy = 8 }) {
  const root = new THREE.Group();
  root.name = "decor";
  scene.add(root);
  root.add(contactShadow(box));

  let screenMesh = null;
  if (gltf) {
    const toon = (src) => {
      if (src.map) src.map.anisotropy = maxAnisotropy; // carrelage net même vu de biais
      return new THREE.MeshToonMaterial({ gradientMap, map: src.map || null, color: cfg.modelTint });
    };
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name.startsWith("TV_Ecran")) {
        screenMesh = o;
        return;
      }
      const src = o.material;
      if (o.name.startsWith("Decor_Sol") && splitFloorWalls(o.geometry)) {
        // deux matériaux (même texture) : sol et murs réglables séparément
        o.material = [toon(src), toon(src)];
        o.material[0].userData.lightGroup = "sol";
        o.material[1].userData.lightGroup = "murs";
      } else {
        o.material = toon(src);
      }
      src.dispose(); // matériau glTF d'origine remplacé (sa texture reste utilisée)
      o.userData.lightGroup = lightGroupOf(o.name);
      if (cfg.modelEdges) {
        o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 40), new THREE.LineBasicMaterial({ color: PINK })));
      }
    });
    root.add(gltf.scene);
  }
  return { root, screenMesh };
}
