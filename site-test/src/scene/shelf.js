// Construction du rayon : normalisation de l'armoire, détection des étagères,
// prototype de bombe et remplissage aléatoire façon "rayon de magasin".

import * as THREE from "three";
import { addOutline } from "./materials.js";

/**
 * Supprime les travées latérales éventuelles, met l'armoire à l'échelle et la
 * centre à l'origine. Renvoie sa boîte englobante finale.
 *
 * L'export d'origine contenait 3 travées ("Rack"/"Armoir"/"Etiquette" =
 * centrale, suffixe 001 = gauche, 002 = droite) ; armoire.glb n'en a plus
 * qu'une, mais on garde ce nettoyage au cas où on ré-exporte la version 3 travées.
 */
export function normalizeRack(rack) {
  ["001", "002"].forEach((suffix) => {
    ["Rack", "Armoir", "Etiquette"].forEach((name) => {
      const obj = rack.getObjectByName(name + suffix);
      if (obj && obj.parent) obj.parent.remove(obj);
    });
  });
  const box = new THREE.Box3().setFromObject(rack);
  const size = box.getSize(new THREE.Vector3());
  // Largeur cible 11/3 : calibrée à l'origine pour 3 travées de 11 au total, on
  // garde la même échelle absolue (et donc la même taille de bombes).
  rack.scale.setScalar(11 / 3 / size.x);
  box.setFromObject(rack);
  rack.position.sub(box.getCenter(new THREE.Vector3()));
  rack.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(rack);
}

/**
 * Détection des niveaux d'étagère : rayons verticaux, on garde les surfaces
 * horizontales orientées vers le haut. Renvoie les 3 niveaux utilisés et la
 * hauteur libre minimale au-dessus d'eux (pour dimensionner les bombes).
 */
export function detectShelfRows(rackMeshes, box) {
  const probe = new THREE.Raycaster();
  const nrm = new THREE.Vector3();
  const origin = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const levels = [];
  for (let fx = -0.44; fx <= 0.44; fx += 0.04) {
    for (let fz = 0.3; fz <= 0.75; fz += 0.09) {
      origin.set(
        box.min.x + (box.max.x - box.min.x) * (0.5 + fx),
        box.max.y + 1,
        box.min.z + (box.max.z - box.min.z) * fz
      );
      probe.set(origin, down);
      probe.intersectObjects(rackMeshes, false).forEach((h) => {
        if (!h.face) return;
        nrm.copy(h.face.normal).transformDirection(h.object.matrixWorld);
        if (nrm.y > 0.6 && !levels.some((v) => Math.abs(v - h.point.y) < 0.12)) levels.push(h.point.y);
      });
    }
  }
  levels.sort((a, b) => a - b);
  let rows = levels.filter((y) => y < box.max.y - 0.3);
  rows = rows.filter((y) => {
    const above = levels.find((v) => v > y + 0.05);
    return above === undefined || above - y >= 0.8;
  });
  if (rows.length > 3) {
    const start = Math.max(0, Math.floor(rows.length / 2) - 1);
    rows = rows.slice(start, start + 3);
  }
  if (!rows.length) rows = [-2.4, -0.2, 2.0];
  let clearance = 2.2;
  rows.forEach((y) => {
    const above = levels.find((v) => v > y + 0.05);
    if (above !== undefined) clearance = Math.min(clearance, above - y);
  });
  return { rows, clearance, levels };
}

/** Prototype de bombe normalisé : hauteur canH, posé sur y=0, centré en x/z. */
export function createSprayPrototype(sprayRoot, canH) {
  let box = new THREE.Box3().setFromObject(sprayRoot);
  const size = box.getSize(new THREE.Vector3());
  sprayRoot.scale.setScalar(canH / size.y);
  sprayRoot.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(sprayRoot);
  const center = box.getCenter(new THREE.Vector3());
  sprayRoot.position.set(
    sprayRoot.position.x - center.x,
    sprayRoot.position.y - box.min.y,
    sprayRoot.position.z - center.z
  );
  const proto = new THREE.Group();
  proto.add(sprayRoot);
  return { proto, canD: canH * (size.x / size.y) }; // canD = diamètre après mise à l'échelle
}

/**
 * Intérieur réel d'une étagère à la hauteur `y` : rayons horizontaux depuis le
 * centre vers le fond et les côtés (la boîte englobante inclut l'épaisseur des
 * parois, ce qui laissait les bombes traverser le fond de l'armoire).
 */
function measureInterior(rackMeshes, box, y, probeH) {
  const ray = new THREE.Raycaster();
  const first = (origin, dir) => {
    ray.set(origin, dir);
    const hit = ray.intersectObjects(rackMeshes, false)[0];
    return hit ? hit.point : null;
  };
  const h = y + probeH;
  const back = first(new THREE.Vector3(0, h, box.max.z + 1), new THREE.Vector3(0, 0, -1));
  const left = first(new THREE.Vector3(0, h, 0), new THREE.Vector3(-1, 0, 0));
  const right = first(new THREE.Vector3(0, h, 0), new THREE.Vector3(1, 0, 0));
  return {
    back: back ? back.z : box.min.z,
    front: box.max.z, // bord avant des tablettes
    left: left ? left.x : box.min.x,
    right: right ? right.x : box.max.x,
  };
}

/** Distance (plan XZ) entre un point et un segment [a, b]. */
function distToSegment(p, a, b) {
  const abx = b.x - a.x;
  const abz = b.z - a.z;
  const len2 = abx * abx + abz * abz || 1;
  const t = THREE.MathUtils.clamp(((p.x - a.x) * abx + (p.z - a.z) * abz) / len2, 0, 1);
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}

/**
 * Répartit les produits sur les étagères. Un produit sans étagère (shelf null)
 * ou en surplus sur une étagère pleine va sur l'étagère la moins remplie : aucun
 * produit n'est jamais écarté. Si tout est plein, l'étagère reçoit simplement
 * plus de colonnes (plus serrées) plutôt que de perdre des produits.
 */
function assignRows(cans, capacities) {
  const nRows = capacities.length;
  const groups = Array.from({ length: nRows }, () => []);
  const toPlace = [];
  cans.forEach((spec) => {
    if (spec.shelf == null || spec.shelf < 0) toPlace.push(spec);
    else groups[Math.min(spec.shelf, nRows - 1)].push(spec);
  });
  groups.forEach((g, r) => {
    while (g.length > Math.max(1, capacities[r])) toPlace.unshift(g.pop());
  });
  // l'étagère qui a le plus de place libre reçoit le surplus
  toPlace.forEach((spec) => {
    let best = 0;
    for (let r = 1; r < nRows; r++) {
      if (capacities[r] - groups[r].length > capacities[best] - groups[best].length) best = r;
    }
    groups[best].push(spec);
  });
  return groups;
}

// Probabilités par colonne : trou simple (rayon dévalisé) et trou de 2 colonnes
// accueillant une bombe couchée (une colonne seule est plus étroite que la bombe).
const EMPTY_CHANCE = 0.08;
const FALLEN_GAP_CHANCE = 0.1;

/**
 * Remplit les étagères. Disposition : une travée, 3 niveaux ; 9 colonnes par
 * étagère, et pour chaque colonne 1 à 3 bombes en profondeur. Quelques
 * colonnes restent vides ; certains trous de 2 colonnes accueillent une bombe
 * couchée (décor), posée seulement si elle ne touche ni l'armoire ni une autre bombe.
 *
 * @returns {{ canGroups: THREE.Group[], pickables: THREE.Mesh[], canMeshes: THREE.Mesh[], outlines: THREE.Mesh[] }}
 */
export function populateShelf({ scene, box, rackMeshes, rows, canH, canD, proto, cans, labels, labelTex, mat, outlineMat, blockers = [] }) {
  // Matériaux partagés entre les bombes de même étiquette / même bouchon : avant,
  // chaque bombe clonait les siens (≈ 270 matériaux au lieu d'une vingtaine).
  const materialCache = new Map();
  const shared = (key, base, setup) => {
    if (!materialCache.has(key)) {
      const m = base.clone();
      setup(m);
      materialCache.set(key, m);
    }
    return materialCache.get(key);
  };
  const canGroups = [];
  const pickables = [];
  const canMeshes = [];
  const outlines = [];

  const radius = canD / 2;
  const zFront = box.min.z + (box.max.z - box.min.z) * 0.98;
  const depthStep = canD * 0.8; // pas serré pour que 3 bombes tiennent en profondeur
  const usableW = (box.max.x - box.min.x) * 0.84;
  const targetCols = 9;

  /** Crée une bombe : debout à (x, y, z), ou couchée selon `fallen` ({ quaternion }). */
  const buildOne = (spec, x, y, z, { fallen = null, pickable = true } = {}) => {
    // g = ancrage fixe (position sur l'étagère, jamais tourné pendant le focus).
    // pivot = point de rotation interactif (spin d'exposition + drag), centré sur
    // le corps de la bombe : tourner autour de la base donnait un effet de
    // "charnière au sol".
    const g = new THREE.Group();
    const pivot = new THREE.Group();
    pivot.position.y = canH / 2;
    g.add(pivot);
    const model = proto.clone(true);
    model.position.y = -canH / 2;
    pivot.add(model);

    const meshes = [];
    model.traverse((o) => {
      if (o.isMesh) meshes.push(o);
    });
    meshes.forEach((o) => {
      const name = o.material && o.material.name;
      if (name === "GREY") {
        // corps : reçoit l'étiquette du produit (un matériau par étiquette, partagé)
        o.material = shared(`body|${spec.tex}`, o.material, (m) => {
          m.map = labelTex[spec.tex];
          m.roughness = mat.canRoughness;
          m.metalness = mat.canMetalness;
        });
        o.userData.isCap = false;
      } else if (name === "Top GREY" || name === "Material.003") {
        // piston + collier : couleur du bouchon du produit (un matériau par couleur et pièce)
        o.material = shared(`cap|${name}|${spec.cap}`, o.material, (m) => {
          m.color = new THREE.Color(spec.cap);
          m.transparent = mat.capTransparent;
          m.opacity = mat.capOpacity;
          m.roughness = mat.capRoughness;
          m.metalness = mat.capMetalness;
        });
        o.userData.isCap = true;
      }
      o.userData.canGroup = g;
      o.userData.stdMaterial = o.material;
      if (pickable) pickables.push(o);
      canMeshes.push(o);
      outlines.push(addOutline(o, outlineMat, mat.outlineScaleCan));
    });

    if (fallen) {
      // (x, y, z) = centre de la bombe couchée ; g est ancré à sa base, on
      // décale donc de la demi-longueur le long de son axe
      g.quaternion.copy(fallen.quaternion);
      const toCenter = new THREE.Vector3(0, canH / 2, 0).applyQuaternion(g.quaternion);
      g.position.set(x, y, z).sub(toCenter);
    } else {
      g.position.set(x, y + 0.01, z);
      g.rotation.y = Math.random() * Math.PI * 2;
    }

    g.userData = {
      spec,
      label: labels[spec.tex],
      homePos: g.position.clone(),
      baseScale: 1, // échelle de repos (le survol l'agrandit de quelques %)
      pivot,
      fallSign: Math.random() < 0.5 ? 1 : -1, // le piston éjecté part à gauche ou à droite
    };
    // "Top044" = piston/buse coloré du modèle Blender ("Top.044" dans le .glb,
    // le point est retiré par GLTFLoader) : éjecté puis tombe au sol au clic.
    const topPiece = g.getObjectByName("Top044");
    if (topPiece) {
      g.userData.topPiece = topPiece;
      g.userData.topHomePos = topPiece.position.clone();
    }
    canGroups.push(g);
    scene.add(g);
  };

  /**
   * Bombe couchée dans un trou : centrée dans la profondeur réelle, légèrement
   * de biais. On teste quelques angles ; si aucun ne tient sans toucher
   * l'armoire ou une bombe debout, on ne la pose pas.
   */
  const placeFallen = (spec, x, y, inside, standing) => {
    const zMid = (inside.back + inside.front) / 2;
    const center = new THREE.Vector3(x, y + radius + 0.01, zMid);
    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    const flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() < 0.5 ? 0 : Math.PI);
    const margin = 0.01;
    for (const yaw of [(Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.2, 0]) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiply(flip).multiply(tilt);
      const axis = new THREE.Vector3(0, canH / 2, 0).applyQuaternion(q);
      const a = { x: center.x - axis.x, z: center.z - axis.z };
      const b = { x: center.x + axis.x, z: center.z + axis.z };
      // encombrement d'un cylindre couché : demi-longueur projetée + rayon projeté
      const ux = Math.abs(axis.x) / (canH / 2);
      const uz = Math.abs(axis.z) / (canH / 2);
      const halfZ = Math.abs(axis.z) + radius * ux;
      const halfX = Math.abs(axis.x) + radius * uz;
      const inRack =
        center.z - halfZ >= inside.back + margin &&
        center.z + halfZ <= inside.front - margin &&
        center.x - halfX >= inside.left + margin &&
        center.x + halfX <= inside.right - margin;
      if (!inRack) continue;
      if (standing.some((p) => distToSegment(p, a, b) < canD + margin)) continue;
      buildOne(spec, center.x, center.y, center.z, { fallen: { quaternion: q }, pickable: false });
      return;
    }
  };

  // Grille fixe de targetCols colonnes ; une colonne est "bloquée" quand un
  // objet du décor (pot, carton… de decor.glb) occupe sa place sur l'étagère.
  const gridX = (c) => (c / (targetCols - 1) - 0.5) * usableW;
  const blocked = (x, y) =>
    blockers.some(
      (b) =>
        b.max.y > y + 0.02 && b.min.y < y + canH &&
        b.max.x > x - radius && b.min.x < x + radius &&
        b.max.z > box.min.z && b.min.z < box.max.z
    );
  const freeCols = rows.map((y) => [...Array(targetCols).keys()].filter((c) => !blocked(gridX(c), y)));
  const rowGroups = assignRows(cans, freeCols.map((f) => f.length));

  rowGroups.forEach((group, row) => {
    if (!group.length) return;
    const y = rows[row];
    const inside = measureInterior(rackMeshes, box, y, canD * 0.5);
    const zBack = inside.back + 0.01;

    // positions disponibles ; si l'étagère déborde (plus de produits que de
    // places libres), on resserre sur toute la largeur plutôt que de perdre un produit
    let slotsX = freeCols[row].map(gridX);
    let adjacent = (k) => freeCols[row][k + 1] === freeCols[row][k] + 1;
    if (group.length > slotsX.length) {
      console.warn(`Étagère ${row} : trop de produits pour la place libre, colonnes resserrées`);
      const n = group.length;
      slotsX = [...Array(n).keys()].map((c) => (n > 1 ? (c / (n - 1) - 0.5) * usableW : 0));
      adjacent = () => true;
    }

    // Au moins une place par produit ; les places restantes dupliquent des
    // produits (groupés, comme plusieurs façades du même produit).
    const nCols = slotsX.length;
    const cols = [];
    const base = Math.floor(nCols / group.length);
    const extra = nCols - base * group.length;
    group.forEach((spec, gi) => {
      const copies = base + (gi < extra ? 1 : 0);
      for (let c = 0; c < copies; c++) cols.push(spec);
    });
    const xOf = (k) => slotsX[k];

    // Trous : on ne vide une place que si son produit reste présent ailleurs
    // sur l'étagère (sinon le projet deviendrait inaccessible).
    const gaps = new Set();
    const fallSlots = [];
    const stillOnShelf = (cs) =>
      cs.every((c) => cols.some((spec, i) => spec === cols[c] && !gaps.has(i) && !cs.includes(i)));
    for (let c = 0; c < nCols; c++) {
      if (gaps.has(c)) continue;
      const r = Math.random();
      if (r < FALLEN_GAP_CHANCE && c + 1 < nCols && adjacent(c) && stillOnShelf([c, c + 1])) {
        gaps.add(c);
        gaps.add(c + 1);
        fallSlots.push({ x: (xOf(c) + xOf(c + 1)) / 2, spec: cols[c + (Math.random() < 0.5 ? 0 : 1)] });
      } else if (r < FALLEN_GAP_CHANCE + EMPTY_CHANCE && stillOnShelf([c])) {
        gaps.add(c);
      }
    }

    const standing = []; // obstacles (x, z) de cette étagère : bombes debout + objets du décor
    for (let c = 0; c < targetCols; c++) {
      if (blocked(gridX(c), y)) {
        for (let k = 0; k < 3; k++) standing.push({ x: gridX(c), z: zFront - radius - k * depthStep });
      }
    }
    cols.forEach((spec, col) => {
      if (gaps.has(col)) return;
      const x = xOf(col);
      const depth = 1 + Math.floor(Math.random() * 3);
      for (let k = 0; k < depth; k++) {
        // au-delà de la façade, une bombe sur trois manque à l'appel
        if (k > 0 && Math.random() < 0.35) continue;
        const z = zFront - radius - k * depthStep + (Math.random() - 0.5) * 0.03;
        if (z - radius < zBack) break; // ne pas traverser le fond
        const cx = x + (Math.random() - 0.5) * 0.05;
        buildOne(spec, cx, y, z);
        standing.push({ x: cx, z });
      }
    });

    fallSlots.forEach((slot) => placeFallen(slot.spec, slot.x, y, inside, standing));
  });

  // garde-fou : chaque produit doit avoir au moins une bombe cliquable
  const onShelf = new Set(pickables.map((m) => m.userData.canGroup.userData.spec));
  const absent = cans.filter((spec) => !onShelf.has(spec));
  if (absent.length) console.warn("Produits absents du rayon :", absent.map((s) => s.project));

  return { canGroups, pickables, canMeshes, outlines };
}
