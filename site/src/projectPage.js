// Page dédiée d'un projet (#/projet/<id>) : mise en page éditoriale plein écran,
// construite à partir de projects.js. Ce module ne fait que le rendu DOM ;
// l'ouverture / fermeture, l'historique et la pause de la scène sont dans router.js.

import { PROJECTS } from "./projects.js";
import { canForProjectKey } from "./catalog.js";
import { createMediaEl, makeZoomable, setLightboxImages, openLightbox } from "./ui.js";
import { watchMedia, unwatchMedia } from "./mediaFocus.js";

const root = document.getElementById("project-page");

// Accent par défaut (rose du titre du site) et accent de secours pour les
// bouchons trop sombres, illisibles sur le fond noir de la page.
const DEFAULT_ACCENT = "#e95ef3";
const DARK_ACCENT_FALLBACK = "#d8f0ff";
const MIN_ACCENT_LUMINANCE = 0.08;

export const projectKeys = () => Object.keys(PROJECTS);
export const projectHref = (key) => `#/projet/${encodeURIComponent(key)}`;

/** Petit utilitaire DOM : el("p", "classe", "texte" | [enfants]). */
function el(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (Array.isArray(content)) node.append(...content.filter(Boolean));
  else if (content != null) node.textContent = content;
  return node;
}

function luminance(hex) {
  const n = parseInt(hex.replace("#", ""), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Couleur de la bombe (bouchon) + accent lisible pour le texte. */
function accentFor(spec) {
  const cap = (spec && spec.cap) || DEFAULT_ACCENT;
  const readable = /^#[0-9a-f]{6}$/i.test(cap) && luminance(cap) >= MIN_ACCENT_LUMINANCE ? cap : DARK_ACCENT_FALLBACK;
  return { cap, readable };
}

export function adjacentKeys(key) {
  const keys = projectKeys();
  const i = keys.indexOf(key);
  if (i < 0 || keys.length < 2) return { prev: null, next: null };
  return { prev: keys[(i - 1 + keys.length) % keys.length], next: keys[(i + 1) % keys.length] };
}

// ------------------------------------------------------------------ blocs de la page

function renderBar(index, total) {
  const back = el("button", "ppage__back", "◂ Retour au rayon");
  back.type = "button";
  back.dataset.action = "close";
  const counter = `DOSSIER ${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const osd = el("span", "ppage__osd", [el("span", "ppage__rec", "● REC"), el("span", null, counter)]);
  return el("header", "ppage__bar", [back, el("span", "ppage__brand", "CRUNCH FOLIO"), osd]);
}

/**
 * Le visiteur a déjà cliqué sur le site (bombe → « Voir le projet ») : les navigateurs
 * autorisent alors la lecture automatique avec le son. Arrivée par un lien direct :
 * pas de clic, la vidéo principale démarre muette.
 */
const soundAllowed = () => !!navigator.userActivation?.hasBeenActive;

/** Vidéo principale : lecture auto avec le son si possible, sinon muette. */
function autoplayHero(video) {
  if (!soundAllowed()) return; // reste en lecture auto muette (attribut autoplay)
  video.autoplay = false;
  video.muted = false;
  video.play().catch(() => {
    // son refusé malgré tout (réglage du navigateur) : repli en lecture muette
    video.muted = true;
    video.play().catch(() => {});
  });
}

function renderHero(proj, images) {
  const frame = el("div", "ppage__hero-frame");
  if (proj.hero) {
    const media = createMediaEl(proj.hero, { autoplay: true, title: proj.title });
    if (proj.hero.type === "video") autoplayHero(media);
    // YouTube : lecture auto seulement avec le son autorisé (sinon le lecteur attend un clic)
    if (proj.hero.type === "youtube" && soundAllowed()) media.src += "&autoplay=1";
    if (proj.hero.type === "image") {
      images.push({ src: proj.hero.src, alt: proj.title });
      makeZoomable(media, proj.hero.src);
    }
    frame.append(media);
  } else {
    frame.append(el("div", "ppage__nosignal", [el("strong", null, "PAS DE SIGNAL"), el("span", null, "Dossier en cours de montage")]));
  }
  const osd = el("div", "ppage__hero-osd", [el("span", null, "CAM 04"), el("span", null, proj.hero ? "LECTURE ▸" : "— — —")]);
  return el("section", "ppage__hero", [frame, osd]);
}

function renderHead(proj, spec, index) {
  const dot = el("span", "ppage__dot");
  const kicker = el("p", "ppage__kicker", [dot, el("span", null, `N°${String(index + 1).padStart(2, "0")} — ${spec ? `${spec.brand} / ${spec.color}` : "Projet"}`)]);
  const meta = [proj.year, ...(proj.tags || [])].filter(Boolean);
  const tags = meta.length ? el("ul", "ppage__tags", meta.map((t) => el("li", null, String(t)))) : null;
  const title = el("h1", "ppage__title", proj.title);
  title.id = "ppage-title";
  title.tabIndex = -1; // reçoit le focus à l'ouverture (lecteurs d'écran)
  return el("header", "ppage__head", [kicker, title, el("p", "ppage__lede", proj.desc), tags]);
}

function renderLinks(links) {
  if (!links || !links.length) return null;
  const items = links.map((link) => {
    const a = el("a", null, `${link.label} ↗`);
    a.href = link.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return el("li", null, [a]);
  });
  return el("div", "ppage__links", [el("h2", "ppage__label", "Liens"), el("ul", null, items)]);
}

/** Crédits des musiques utilisées dans les vidéos du projet (champ `music`). */
function renderMusic(music) {
  if (!music || !music.length) return null;
  const items = music.map(({ title, artist, href }) => {
    const label = `${title} — ${artist}`;
    if (!href) return el("li", null, label);
    const a = el("a", null, `${label} ↗`);
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    return el("li", null, [a]);
  });
  return el("div", "ppage__links ppage__music", [el("h2", "ppage__label", "Musique"), el("ul", null, items)]);
}

function renderBody(proj) {
  const paras = proj.comingSoon ? ["Ce projet arrive bientôt sur le rayon : textes et visuels en préparation."] : proj.body || [];
  const text = el("div", "ppage__text", paras.map((p) => el("p", null, p)));
  const asideParts = [renderLinks(proj.links), renderMusic(proj.music)].filter(Boolean);
  const aside = asideParts.length ? el("aside", "ppage__aside", asideParts) : null;
  return el("section", "ppage__body", [text, aside]);
}

function renderGallery(proj, images) {
  const items = proj.gallery || [];
  if (!items.length) return null;
  const grid = el(
    "div",
    "ppage__grid",
    items.map((item) => {
      const media = createMediaEl(item, { title: proj.title });
      if (item.type === "image") {
        images.push({ src: item.src, alt: proj.title });
        makeZoomable(media, item.src);
      }
      return el("figure", `ppage__cell ppage__cell--${item.type}`, [media]);
    })
  );
  return el("section", "ppage__gallery", [el("h2", "ppage__label", "Images & vidéos"), grid]);
}

function navLink(key, word, dir) {
  if (!key) return el("span");
  const a = el("a", `ppage__step ppage__step--${dir}`, [el("span", "ppage__label", word), el("span", "ppage__step-title", PROJECTS[key].title)]);
  a.href = projectHref(key);
  a.dataset.step = dir === "prev" ? "-1" : "1";
  const cap = canForProjectKey(key);
  if (cap) a.style.setProperty("--step-accent", accentFor(cap).readable);
  return a;
}

function renderNav(key) {
  const { prev, next } = adjacentKeys(key);
  const back = el("button", "ppage__back ppage__back--big", "Retour au rayon");
  back.type = "button";
  back.dataset.action = "close";
  return el("nav", "ppage__nav", [navLink(prev, "◂ Précédent", "prev"), back, navLink(next, "Suivant ▸", "next")]);
}

// ------------------------------------------------------------------ API

/** Arrête vidéos et iframes (sinon le son et les téléchargements continuent). */
export function clearProjectPage() {
  unwatchMedia();
  root.querySelectorAll("video").forEach((v) => {
    v.pause();
    v.removeAttribute("src");
    v.load();
  });
  root.replaceChildren();
  setLightboxImages([]);
}

/** Construit la page du projet `key` ; `spec` = bombe cliquée (sinon la première du catalogue). */
export function renderProjectPage(key, spec = canForProjectKey(key)) {
  const proj = PROJECTS[key];
  if (!proj) return false;
  clearProjectPage();
  const keys = projectKeys();
  const index = keys.indexOf(key);
  const accent = accentFor(spec);
  root.style.setProperty("--accent", accent.readable);
  root.style.setProperty("--cap", accent.cap);

  const images = [];
  const article = el("article", "ppage__article", [
    renderHero(proj, images),
    renderHead(proj, spec, index),
    renderBody(proj),
    renderGallery(proj, images),
  ]);
  root.append(renderBar(index, keys.length), article, renderNav(key));
  watchMedia(root); // son coupé en fondu quand une vidéo sort de l'écran
  setLightboxImages(images.filter((im, i) => images.findIndex((o) => o.src === im.src) === i));
  root.scrollTop = 0;
  return true;
}

export const pageRoot = root;

// délégation : images cliquables de la page → visionneuse
root.addEventListener("click", (e) => {
  const z = e.target.closest(".is-zoomable");
  if (z) openLightbox(z.dataset.zoomSrc);
});
root.addEventListener("keydown", (e) => {
  const z = e.target.closest?.(".is-zoomable");
  if (z && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    openLightbox(z.dataset.zoomSrc);
  }
});
