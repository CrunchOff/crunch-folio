// Style des matériaux : cel-shading (MeshToonMaterial) + contours "inverted hull".
// Chaque mesh garde son matériau d'origine dans userData.stdMaterial, ce qui
// permet de repasser en style "Standard" via MATERIAL_DEFAULTS.style.

import * as THREE from "three";

export const TOON_STYLE = "Toon (cel-shading)";

// Un seul MeshToonMaterial par (matériau d'origine, teinte forcée) : les bombes de
// même étiquette / même bouchon partagent leur matériau d'origine (voir shelf.js),
// donc aussi leur version toon.
const toonCache = new WeakMap();

/** Rampe 3 tons pour MeshToonMaterial. */
export function createToonGradient() {
  const tex = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createOutlineMaterial(params) {
  return new THREE.MeshBasicMaterial({
    color: params.outlineColor,
    side: THREE.BackSide,
    visible: params.outlineOn,
  });
}

/** Ajoute un contour (copie agrandie, faces arrière) comme enfant du mesh. */
export function addOutline(mesh, material, scale) {
  const outline = new THREE.Mesh(mesh.geometry, material);
  outline.scale.setScalar(scale);
  mesh.add(outline);
  return outline;
}

/**
 * Bascule un mesh en toon ou en standard. `colorOverride` remplace la couleur
 * diffuse en toon (utile quand le matériau d'origine n'en a pas d'exploitable).
 */
export function applyStyle(mesh, { toon, gradientMap, colorOverride }) {
  const std = mesh.userData.stdMaterial;
  if (!std) return;
  if (!toon) {
    mesh.material = std;
    return;
  }
  let byTint = toonCache.get(std);
  if (!byTint) toonCache.set(std, (byTint = new Map()));
  const key = colorOverride || "";
  if (!byTint.has(key)) {
    byTint.set(
      key,
      new THREE.MeshToonMaterial({
        color: colorOverride ? new THREE.Color(colorOverride) : std.color ? std.color.clone() : new THREE.Color(0xffffff),
        map: std.map || null,
        transparent: std.transparent,
        opacity: std.opacity,
        gradientMap,
      })
    );
  }
  mesh.material = byTint.get(key);
}

/** Roughness/metalness (n'ont d'effet visible qu'en style Standard). */
export function setPbr(material, roughness, metalness) {
  if (!material) return;
  if (material.roughness !== undefined) material.roughness = roughness;
  if (material.metalness !== undefined) material.metalness = metalness;
}
