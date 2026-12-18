// Catalogue final des bombes du rayon : les entrées de CANS (config.js), plus
// une bombe générée automatiquement pour chaque projet de projects.js qui n'en
// a pas encore. Garantit qu'aucun projet ne disparaît du rayon : il suffit
// d'ajouter une fiche dans projects.js pour qu'une bombe apparaisse.

import { CANS } from "./config.js";
import { PROJECTS } from "./projects.js";

// Teintes de bouchon des bombes générées (étiquette RACKTONA neutre).
const AUTO_CAPS = [
  ["#2a6df4", "Universal Blue"],
  ["#f28c28", "Universal Orange"],
  ["#1fa67a", "Universal Green"],
  ["#8a4fd8", "Universal Violet"],
  ["#e8c21a", "Universal Yellow"],
  ["#d93a3a", "Universal Red"],
];

export function buildCatalog() {
  const withCan = new Set(CANS.map((c) => c.project));
  const missing = Object.keys(PROJECTS).filter((key) => !withCan.has(key));
  const auto = missing.map((project, i) => {
    const [cap, color] = AUTO_CAPS[i % AUTO_CAPS.length];
    // shelf: null → placée automatiquement sur l'étagère la moins remplie
    return { tex: "rack", cap, brand: "RACKTONA", color, shelf: null, project };
  });
  if (auto.length) {
    console.info(
      `Bombes ajoutées automatiquement pour ${auto.length} projet(s) sans entrée dans CANS :`,
      missing.join(", ")
    );
  }
  return [...CANS, ...auto];
}

let cached = null;

/** Catalogue calculé une seule fois (partagé par la scène et la page projet). */
export function getCatalog() {
  if (!cached) cached = buildCatalog();
  return cached;
}

/** Première bombe du catalogue qui porte ce projet (sa couleur sert d'accent à la page). */
export function canForProjectKey(key) {
  return getCatalog().find((c) => c.project === key) || null;
}
