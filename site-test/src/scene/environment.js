// Fond (uni ou dégradé), brouillard et éclairage, à partir de BG_DEFAULTS /
// LIGHT_DEFAULTS (config.js).

import * as THREE from "three";

const TONE_MAPPINGS = {
  None: THREE.NoToneMapping,
  Linear: THREE.LinearToneMapping,
  Reinhard: THREE.ReinhardToneMapping,
  Cineon: THREE.CineonToneMapping,
  ACESFilmic: THREE.ACESFilmicToneMapping,
};

/**
 * Fond de scène. Renvoie la valeur CSS équivalente, à appliquer à la page pour
 * que les bords (avant le premier rendu, redimensionnement) soient raccord.
 */
export function setupBackground(scene, bg) {
  let css;
  if (bg.mode === "Dégradé") {
    // texture canvas verticale 2 stops
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, bg.color);
    grad.addColorStop(1, bg.color2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    scene.background = tex;
    css = `linear-gradient(${bg.color}, ${bg.color2})`;
  } else {
    scene.background = new THREE.Color(bg.color);
    css = bg.color;
  }
  scene.fog = bg.fogOn ? new THREE.Fog(new THREE.Color(bg.fogColor), bg.fogNear, bg.fogFar) : null;
  return css;
}

export function setupLights(scene, renderer, p) {
  scene.add(new THREE.AmbientLight(p.ambientColor, p.ambientIntensity));
  const sun = new THREE.DirectionalLight(p.sunColor, p.sunIntensity);
  sun.position.set(p.sunX, p.sunY, p.sunZ);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(p.fillColor, p.fillIntensity);
  fill.position.set(p.fillX, p.fillY, p.fillZ);
  scene.add(fill);
  renderer.toneMapping = TONE_MAPPINGS[p.toneMapping] ?? THREE.NoToneMapping;
  renderer.toneMappingExposure = p.exposure;
  return { ambient: scene.children.find((o) => o.isAmbientLight), sun, fill };
}
