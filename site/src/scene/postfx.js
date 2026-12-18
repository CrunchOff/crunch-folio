// Post-traitement "VHS" : flou de transition, puis aberration chromatique, grain
// et trames réunis dans une seule passe (VhsShader). Encapsule l'EffectComposer et expose des réglages simples
// (set / dampTo / setBlur) au lieu de manipuler les uniforms partout.

import { MathUtils } from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { HorizontalBlurShader } from "three/addons/shaders/HorizontalBlurShader.js";
import { VerticalBlurShader } from "three/addons/shaders/VerticalBlurShader.js";
import { VhsShader, ColorGradeShader } from "./shaders.js";

export class VhsPostFx {
  /** @param {{aberration:number, grain:number, scanlineCount:number, scanlineOpacity:number}} initial */
  constructor(renderer, scene, camera, initial) {
    this.renderer = renderer;
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    // Flou de transition (façon motion blur) pendant la mise au point sur une
    // bombe. Placé avant l'aberration/le grain/les trames pour qu'ils restent
    // nets par-dessus l'image floutée (comme un vrai artefact de bande VHS).
    this.hBlur = new ShaderPass(HorizontalBlurShader);
    this.vBlur = new ShaderPass(VerticalBlurShader);
    composer.addPass(this.hBlur);
    composer.addPass(this.vBlur);
    // aberration + grain + trames en une seule passe (voir VhsShader)
    this.vhs = new ShaderPass(VhsShader);
    composer.addPass(this.vhs);
    composer.addPass(new OutputPass());
    // étalonnage en toute fin, sur l'image finale en sRGB (voir GRADE_DEFAULTS)
    this.grade = new ShaderPass(ColorGradeShader);
    composer.addPass(this.grade);
    this.composer = composer;
    this.set(initial);
    this.setBlur(0);
  }

  get values() {
    const u = this.vhs.uniforms;
    return {
      aberration: u.amount.value,
      grain: u.intensity.value,
      scanlineCount: u.linesCount.value,
      scanlineOpacity: u.opacity.value,
    };
  }

  /** Applique les valeurs fournies (les clés absentes sont ignorées). */
  set({ aberration, grain, scanlineCount, scanlineOpacity }) {
    const u = this.vhs.uniforms;
    if (aberration !== undefined) u.amount.value = aberration;
    if (grain !== undefined) u.intensity.value = grain;
    if (scanlineCount !== undefined) u.linesCount.value = scanlineCount;
    if (scanlineOpacity !== undefined) u.opacity.value = scanlineOpacity;
  }

  /** Étalonnage final : clés de GRADE_DEFAULTS (hue en degrés), les clés absentes sont ignorées. */
  setGrade(values) {
    const u = this.grade.uniforms;
    for (const [k, v] of Object.entries(values)) {
      if (!u[k]) continue;
      u[k].value = k === "hue" ? MathUtils.degToRad(v) : v;
    }
    // réglages neutres : passe sautée
    const neutral =
      u.brightness.value === 0 && u.contrast.value === 1 && u.saturation.value === 1 && u.hue.value === 0 &&
      u.inBlack.value === 0 && u.inWhite.value === 1 && u.gamma.value === 1 && u.outBlack.value === 0 && u.outWhite.value === 1;
    this.grade.enabled = !neutral;
  }

  /** Rapproche toutes les valeurs de `target` (damping indépendant du framerate). */
  dampTo(target, lambda, dt) {
    const cur = this.values;
    const next = {};
    for (const k of Object.keys(cur)) next[k] = MathUtils.damp(cur[k], target[k], lambda, dt);
    this.set(next);
  }

  /**
   * Rayon de flou en pixels physiques. On divise par la taille réelle du buffer
   * (et non la taille CSS) car le composer travaille en pixels physiques
   * (CSS × devicePixelRatio) : sinon le flou serait ~1.5-2x plus fort que prévu.
   */
  setBlur(px) {
    const c = this.renderer.domElement;
    this.hBlur.uniforms.h.value = px / Math.max(1, c.width);
    this.vBlur.uniforms.v.value = px / Math.max(1, c.height);
    // flou imperceptible : les deux passes plein écran sont sautées (la plupart du temps)
    this.hBlur.enabled = this.vBlur.enabled = px > 0.05;
  }

  /** Déformation fisheye (0 = aucune) ; utilisée pendant le gros plan d'une bombe. */
  get fisheye() {
    return this.vhs.uniforms.fisheye.value;
  }

  set fisheye(k) {
    this.vhs.uniforms.fisheye.value = k;
  }

  setSize(w, h, pixelRatio) {
    this.vhs.uniforms.aspect.value = w / Math.max(1, h);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
  }

  render(timeSeconds) {
    this.vhs.uniforms.time.value = timeSeconds;
    this.composer.render();
  }
}
