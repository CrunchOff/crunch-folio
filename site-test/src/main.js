// Point d'entrée de "Boutique Spray 3D".
//   config.js   → réglages de la scène (catalogue des bombes, caméra, effets…)
//   projects.js → contenu des projets affichés dans le panneau
//   ui.js       → HUD / DOM
//   scene/      → scène Three.js (SprayShelfScene orchestre le reste)

import { els, setLoading, setError, isLightboxOpen, closeLightbox, stepLightbox } from "./ui.js";
import { CANS, SHOW_HINT } from "./config.js";
import { PROJECTS } from "./projects.js";
import { initPlayer } from "./player.js";

// Mode réglages (?debug) réservé au test en local : en ligne, ni panneau, ni window.app,
// ni téléchargement de lil-gui.
const DEBUG =
  /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && new URLSearchParams(location.search).has("debug");

els.dragHint.hidden = !SHOW_HINT;

// lecteur de musique : indépendant de la scène 3D (marche même si WebGL échoue)
try {
  initPlayer();
} catch (e) {
  console.warn("Lecteur de musique indisponible :", e);
}

// garde-fou : une bombe qui pointe vers un projet inexistant afficherait un texte générique
for (const c of CANS) {
  if (c.project && !PROJECTS[c.project]) console.warn(`CANS : projet "${c.project}" absent de projects.js`);
}

async function start() {
  try {
    // import dynamique : si three.js (CDN) ou WebGL échoue, on affiche une erreur
    // lisible au lieu d'une page bloquée sur l'écran de chargement
    const { SprayShelfScene } = await import("./scene/SprayShelfScene.js");
    const app = new SprayShelfScene(els.mount);
    // index.html?debug → instance accessible depuis la console (window.app)
    if (DEBUG) {
      window.app = app;
      // touche C : affiche + copie la pose caméra actuelle au format CAM_DEFAULTS
      window.addEventListener("keydown", (e) => {
        if (e.key !== "c" && e.key !== "C") return;
        if (e.target.closest?.("input, textarea, select") || !app.controls) return; // saisie dans le panneau, ou scène pas prête
        const snap = app.cameraSnapshot();
        const text = Object.entries(snap).map(([k, v]) => `  ${k}: ${v},`).join("\n");
        console.log("CAM_DEFAULTS :\n" + text);
        navigator.clipboard?.writeText(text).catch(() => {});
        setError("Pose caméra copiée (presse-papier) — " + Object.entries(snap).map(([k, v]) => `${k} ${v}`).join(" · "));
      });
    }
    els.infoClose.addEventListener("click", () => app.unfocus());
    els.infoPrev.addEventListener("click", () => app.showAdjacentProject(-1));
    els.infoNext.addEventListener("click", () => app.showAdjacentProject(1));
    window.addEventListener("keydown", (e) => {
      // visionneuse ouverte : Échap et ← / → agissent sur elle, pas sur le projet
      if (isLightboxOpen()) {
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") stepLightbox(e.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      if (e.key === "Escape") app.unfocus();
      // ← / → : projet précédent / suivant (sauf dans un lecteur vidéo, qui s'en sert pour avancer)
      if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && !e.target.closest?.("video, iframe, input, textarea")) {
        app.showAdjacentProject(e.key === "ArrowLeft" ? -1 : 1);
      }
    });
    await app.init();
    if (DEBUG) {
      const { setupDebugPanel } = await import("./debug.js");
      setupDebugPanel(app).catch((e) => console.warn("Panneau de debug indisponible :", e));
    }
  } catch (e) {
    console.error(e);
    setLoading(false);
    setError("Erreur de chargement 3D : " + (e && e.message ? e.message : e));
  }
}

start();
