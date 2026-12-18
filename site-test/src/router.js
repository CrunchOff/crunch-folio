// Routage par hash : #/projet/<id> ouvre la page dédiée du projet par-dessus la
// scène 3D, une URL vide revient au rayon. Le hash marche sur GitHub Pages sans
// configuration serveur, et la scène reste chargée : au retour, rien n'est rechargé.
//
// Historique : depuis le rayon, l'ouverture ajoute une entrée (la flèche retour du
// navigateur ramène au rayon) ; précédent / suivant la remplacent (un seul retour
// suffit pour revenir au rayon).

import { PROJECTS } from "./projects.js";
import { playSprayStamp, setError } from "./ui.js";
import { renderProjectPage, clearProjectPage, adjacentKeys, projectHref, pageRoot } from "./projectPage.js";

const ROUTE = /^#\/projet\/([^/?#]+)\/?$/;
const BASE_TITLE = document.title;
// Le tampon spray couvre l'écran ~0,5 s : la page apparaît sous lui, la scène
// n'est suspendue qu'une fois la page entièrement affichée.
const REVEAL_DELAY_MS = 140;
const PAUSE_DELAY_MS = 520;
const LEAVE_MS = 260;

let scene = null; // SprayShelfScene, rattachée quand le module 3D est chargé
let currentKey = null;
let pendingSpec = null; // bombe cliquée : sa couleur sert d'accent à la page
let timers = [];

const later = (fn, ms) => timers.push(setTimeout(fn, ms));
const clearTimers = () => {
  timers.forEach(clearTimeout);
  timers = [];
};

function parseRoute(hash) {
  const m = ROUTE.exec(hash);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return null; // hash mal encodé : traité comme une URL inconnue
  }
}

export const isProjectPageOpen = () => currentKey !== null;

/** Rattache la scène 3D (pause du rendu pendant que la page la couvre). */
export function attachScene(app) {
  scene = app;
  if (currentKey) scene.setPaused(true);
}

function showPage(key) {
  const wasOpen = currentKey !== null;
  const spec = pendingSpec && pendingSpec.project === key ? pendingSpec : undefined;
  pendingSpec = null;
  currentKey = key;
  clearTimers();
  renderProjectPage(key, spec);
  document.title = `${PROJECTS[key].title} — CRUNCH FOLIO`;
  const accent = getComputedStyle(pageRoot).getPropertyValue("--cap").trim();

  if (wasOpen) {
    // projet voisin : petit glitch, la page reste ouverte
    pageRoot.classList.remove("is-switching");
    void pageRoot.offsetWidth;
    pageRoot.classList.add("is-switching");
  } else {
    playSprayStamp(accent);
    pageRoot.classList.remove("is-leaving");
    later(() => {
      pageRoot.hidden = false;
      pageRoot.classList.add("is-entering");
    }, REVEAL_DELAY_MS);
    later(() => scene && scene.setPaused(true), PAUSE_DELAY_MS);
  }
  later(() => pageRoot.querySelector("#ppage-title")?.focus({ preventScroll: true }), REVEAL_DELAY_MS + 20);
}

function hidePage() {
  if (currentKey === null) return;
  currentKey = null;
  clearTimers();
  document.title = BASE_TITLE;
  if (scene) {
    scene.setPaused(false);
    scene.unfocus(); // la bombe rentre au rayon pendant que la page s'efface
  }
  pageRoot.classList.remove("is-entering", "is-switching");
  pageRoot.classList.add("is-leaving");
  later(() => {
    pageRoot.hidden = true;
    pageRoot.classList.remove("is-leaving");
    clearProjectPage();
  }, LEAVE_MS);
  document.querySelector("#mount canvas")?.focus?.({ preventScroll: true });
}

/** Synchronise l'affichage avec l'URL (idempotent : appelé par hashchange ET popstate). */
function handleRoute() {
  const key = parseRoute(location.hash);
  if (key === currentKey) return;
  if (key && PROJECTS[key]) {
    showPage(key);
    return;
  }
  if (key) {
    history.replaceState(null, "", location.pathname + location.search);
    setError(`Projet introuvable : « ${key} »`);
    setTimeout(() => setError(""), 4000);
  }
  hidePage();
}

/** Ouvre la page d'un projet depuis le rayon (`spec` = bombe cliquée). */
export function openProject(key, spec = null) {
  if (!PROJECTS[key]) return;
  pendingSpec = spec;
  history.pushState({ fromShelf: true }, "", projectHref(key));
  handleRoute();
}

/** Projet précédent (-1) / suivant (+1) depuis la page. */
export function stepProject(dir) {
  if (!currentKey) return;
  const { prev, next } = adjacentKeys(currentKey);
  const key = dir < 0 ? prev : next;
  if (!key) return;
  history.replaceState(history.state, "", projectHref(key));
  handleRoute();
}

/** Retour au rayon : vrai retour arrière si on vient du rayon, sinon URL nettoyée. */
export function closeProject() {
  if (!currentKey) return;
  if (history.state && history.state.fromShelf) {
    history.back(); // popstate → handleRoute
    return;
  }
  history.replaceState(null, "", location.pathname + location.search);
  handleRoute();
}

export function initRouter() {
  window.addEventListener("hashchange", handleRoute);
  window.addEventListener("popstate", handleRoute);
  pageRoot.addEventListener("click", (e) => {
    if (e.target.closest("[data-action='close']")) {
      closeProject();
      return;
    }
    const step = e.target.closest("a[data-step]");
    // clic simple : navigation interne ; clic molette / Ctrl : nouvel onglet normal
    if (step && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      stepProject(Number(step.dataset.step));
    }
  });
  handleRoute(); // lien direct vers un projet
}
