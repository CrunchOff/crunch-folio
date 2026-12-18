// Panneau de réglage (index.html?debug uniquement) : luminosité des textures,
// éclairage, fond et cadrage de la bombe sélectionnée, en direct.
//  - Les réglages sont gardés dans ce navigateur : ils survivent au rechargement.
//  - "Copier les réglages" met les blocs BRIGHTNESS, LIGHT_DEFAULTS, BG_DEFAULTS, GRADE_DEFAULTS et FOCUS_DEFAULTS
//    dans le presse-papier, à coller dans src/config.js pour les rendre définitifs.
//  - "Revenir aux valeurs du fichier" oublie les réglages du navigateur.
//  - index.html?debug=cadrage : seulement le cadrage de la bombe sélectionnée.

import { BRIGHTNESS, LIGHT_DEFAULTS, BG_DEFAULTS, GRADE_DEFAULTS, FOCUS_DEFAULTS } from "./config.js";
import { setError } from "./ui.js";

const STORE = "crunchfolio-debug-reglages";

// Textures : multiplicateur de couleur par groupe (1 = texture telle quelle)
const TEXTURES = {
  sol: "Sol / carrelage",
  murs: "Murs",
  rack: "Armoire",
  rackLabel: "Étiquette de l'armoire",
  labels: "Étiquettes des bombes",
  caps: "Bouchons des bombes",
  pots: "Pots de peinture",
  cartons: "Cartons",
  tele: "Télé (coque)",
  ecran: "Écran de la télé",
  objets: "Autres objets",
};

// Éclairage : [clé de LIGHT_DEFAULTS, libellé, min, max] (sans min/max = couleur)
const LIGHTS = [
  ["exposure", "Exposition générale", 0, 2.5],
  ["ambientIntensity", "Ambiance (intensité)", 0, 4],
  ["ambientColor", "Ambiance (couleur)"],
  ["sunIntensity", "Lumière principale", 0, 8],
  ["sunColor", "Lumière principale (couleur)"],
  ["fillIntensity", "Contre-jour", 0, 4],
  ["fillColor", "Contre-jour (couleur)"],
];
// Étalonnage final : [clé de GRADE_DEFAULTS, libellé, min, max, pas]
const GRADE = [
  ["brightness", "Luminosité", -0.5, 0.5, 0.005],
  ["contrast", "Contraste", 0, 2, 0.01],
  ["saturation", "Saturation", 0, 2.5, 0.01],
  ["hue", "Teinte (degrés)", -180, 180, 1],
];
const LEVELS = [
  ["inBlack", "Noir (entrée)", 0, 0.5, 0.005],
  ["inWhite", "Blanc (entrée)", 0.5, 1, 0.005],
  ["gamma", "Gamma (tons moyens)", 0.3, 3, 0.01],
  ["outBlack", "Noir (sortie)", 0, 0.5, 0.005],
  ["outWhite", "Blanc (sortie)", 0.5, 1, 0.005],
];

// Cadrage quand une bombe est sélectionnée (écran en largeur ; en hauteur, voir
// FOCUS_PORTRAIT dans config.js) : [clé de FOCUS_DEFAULTS, libellé, min, max].
// X en fraction de la largeur de l'armoire (0 = milieu, 0.5 = bord droit, ~1 = télé).
const FOCUS = [
  ["focusXFrac", "Bombe : gauche ← → droite", -1.5, 2.5],
  ["focusY", "Bombe : bas ← → haut", -3, 3],
  ["focusZOffset", "Bombe : sortie vers l'avant", 0, 8],
  ["camXFrac", "Caméra : gauche ← → droite", -2, 3],
  ["camY", "Caméra : bas ← → haut", -3, 8],
  ["camZOffset", "Caméra : recul derrière la bombe", 0.2, 20],
  ["lookXFrac", "Regard : gauche ← → droite", -2, 3],
  ["lookY", "Regard : bas ← → haut", -3, 5],
  ["lookZOffset", "Regard : profondeur (− = plus loin)", -12, 4],
  ["fov", "Champ de vision (degrés)", 5, 150],
  ["fisheye", "Fisheye (déformation)", 0, 4],
];

const SUN_DIR = [
  ["sunX", "Gauche ← → droite"],
  ["sunY", "Bas ← → haut"],
  ["sunZ", "Arrière ← → avant"],
];

/** Seulement les clés de cadrage réglables dans le panneau (pas les vitesses). */
function pick(defaults) {
  return Object.fromEntries(FOCUS.map(([k]) => [k, defaults[k]]));
}

function loadSaved() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch {
    return {};
  }
}

function save(state) {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    /* stockage indisponible : les réglages restent valables jusqu'au rechargement */
  }
}

/** Objet JS au format de config.js : clés sans guillemets, chaînes entre guillemets. */
function block(name, obj) {
  const fmt = (v) => (typeof v === "number" ? String(Math.round(v * 1000) / 1000) : JSON.stringify(v));
  return `export const ${name} = {\n${Object.entries(obj).map(([k, v]) => `  ${k}: ${fmt(v)},`).join("\n")}\n};`;
}

export async function setupDebugPanel(app) {
  const { default: GUI } = await import("lil-gui");
  const saved = loadSaved();
  const state = {
    tex: { ...BRIGHTNESS, ...saved.tex },
    light: { ...LIGHT_DEFAULTS, ...saved.light },
    bg: { ...BG_DEFAULTS, ...saved.bg },
    grade: { ...GRADE_DEFAULTS, ...saved.grade },
    focus: { ...pick(FOCUS_DEFAULTS), ...saved.focus },
  };
  const persist = () => save(state);

  // réglages gardés d'une session précédente : on les applique tout de suite
  for (const [k, v] of Object.entries(state.tex)) app.setBrightness(k, v);
  for (const [k] of [...LIGHTS, ...SUN_DIR]) if (saved.light && k in saved.light) app.setLight(k, state.light[k]);
  if (saved.bg) app.setBackground(state.bg);
  for (const [k, v] of Object.entries(state.grade)) app.setGrade(k, v);
  Object.assign(app.focusParams, state.focus);

  const onlyFocus = new URLSearchParams(location.search).get("debug") === "cadrage";
  const gui = new GUI({ title: onlyFocus ? "Cadrage de la bombe sélectionnée" : "Réglages de luminosité" });
  // la classe .title du site (titre CRUNCH FOLIO) déteint sur les titres du panneau
  const style = document.createElement("style");
  style.textContent =
    ".lil-gui .title{font-size:12px;font-weight:600;line-height:var(--title-height);height:var(--title-height);margin:0;color:var(--title-text-color);}" +
    ".lil-gui.root{max-height:calc(100vh - 16px);overflow-y:auto;}"; // panneau plus haut que l'écran : il défile
  document.head.appendChild(style);

  const tex = gui.addFolder("Textures (1 = texture d'origine)");
  for (const [key, label] of Object.entries(TEXTURES)) {
    if (!app.lightGroups[key] || !app.lightGroups[key].size) continue;
    if (state.tex[key] === undefined) state.tex[key] = 1;
    tex
      .add(state.tex, key, 0, 3, 0.01)
      .name(label)
      .onChange((v) => {
        app.setBrightness(key, v);
        persist();
      });
  }

  const light = gui.addFolder("Éclairage de la scène");
  for (const [key, label, min, max] of LIGHTS) {
    const onChange = (v) => {
      app.setLight(key, v);
      persist();
    };
    (min === undefined ? light.addColor(state.light, key) : light.add(state.light, key, min, max, 0.01))
      .name(label)
      .onChange(onChange);
  }
  const dir = light.addFolder("Direction de la lumière principale");
  for (const [key, label] of SUN_DIR) {
    dir
      .add(state.light, key, -15, 15, 0.1)
      .name(label)
      .onChange((v) => {
        app.setLight(key, v);
        persist();
      });
  }
  dir.close();

  const bg = gui.addFolder("Fond");
  const gradient = state.bg.mode === "Dégradé";
  bg.addColor(state.bg, "color")
    .name(gradient ? "Fond (haut)" : "Fond")
    .onChange(() => {
      app.setBackground(state.bg);
      persist();
    });
  if (gradient) {
    bg.addColor(state.bg, "color2")
      .name("Fond (bas)")
      .onChange(() => {
        app.setBackground(state.bg);
        persist();
      });
  }
  bg.close();

  const grade = gui.addFolder("Étalonnage final");
  const addGrade = (folder, [key, label, min, max, step]) =>
    folder
      .add(state.grade, key, min, max, step)
      .name(label)
      .onChange((v) => {
        app.setGrade(key, v);
        persist();
      });
  GRADE.forEach((g) => addGrade(grade, g));
  const levels = grade.addFolder("Niveaux");
  LEVELS.forEach((g) => addGrade(levels, g));

  if (onlyFocus) [tex, light, bg, grade].forEach((f) => f.destroy());

  const focus = onlyFocus ? gui : gui.addFolder("Cadrage d'une bombe sélectionnée");
  for (const [key, label, min, max] of FOCUS) {
    focus
      .add(state.focus, key, min, max, 0.01)
      .name(label)
      .onChange((v) => {
        app.focusParams[key] = v;
        app.refocus(); // la caméra glisse vers le nouveau cadrage si une bombe est sortie
        persist();
      });
  }

  const actions = {
    copier() {
      const focusBlock = block("FOCUS_DEFAULTS", { ...FOCUS_DEFAULTS, ...state.focus });
      const text = onlyFocus ? focusBlock : [block("BRIGHTNESS", state.tex), block("LIGHT_DEFAULTS", state.light), block("BG_DEFAULTS", state.bg), block("GRADE_DEFAULTS", state.grade), focusBlock].join("\n\n");
      navigator.clipboard?.writeText(text).catch(() => {});
      console.log(text);
      setError(onlyFocus ? "Cadrage copié (bloc FOCUS_DEFAULTS)" : "Réglages copiés : à coller dans src/config.js (blocs BRIGHTNESS, LIGHT_DEFAULTS, BG_DEFAULTS, GRADE_DEFAULTS, FOCUS_DEFAULTS)");
    },
    reinitialiser() {
      try {
        localStorage.removeItem(STORE);
      } catch {
        /* rien à oublier */
      }
      Object.assign(state.tex, BRIGHTNESS);
      Object.assign(state.light, LIGHT_DEFAULTS);
      Object.assign(state.bg, BG_DEFAULTS);
      Object.assign(state.grade, GRADE_DEFAULTS);
      Object.assign(state.focus, pick(FOCUS_DEFAULTS));
      Object.assign(app.focusParams, state.focus);
      app.refocus();
      for (const [k, v] of Object.entries(state.grade)) app.setGrade(k, v);
      for (const [k, v] of Object.entries(state.tex)) app.setBrightness(k, v);
      for (const [k] of [...LIGHTS, ...SUN_DIR]) app.setLight(k, state.light[k]);
      app.setBackground(state.bg);
      gui.controllersRecursive().forEach((c) => c.updateDisplay());
    },
  };
  gui.add(actions, "copier").name("Copier les réglages");
  gui.add(actions, "reinitialiser").name("Revenir aux valeurs du fichier");
}
