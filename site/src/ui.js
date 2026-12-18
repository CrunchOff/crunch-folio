// Couche DOM/HUD : références aux éléments d'index.html + toutes les fonctions
// qui les manipulent (chargement, erreur, étiquette de survol, panneau projet,
// effet tampon spray). La scène 3D n'utilise que ces fonctions, jamais les
// éléments DOM bruts, pour garder l'état du HUD centralisé ici.

import { SHOW_HINT, CONTACT_EMAIL, PROJECT_VIEW } from "./config.js";
import { PROJECTS, PROJECT_DESC } from "./projects.js";
import { withYouTubeApi } from "./mediaFocus.js";

const $ = (id) => document.getElementById(id);

export const els = {
  mount: $("mount"),
  loading: $("loading"),
  error: $("error-banner"),
  dragHint: $("drag-hint"),
  hoverTag: $("hover-tag"),
  hoverDot: $("hover-dot"),
  hoverLabel: $("hover-label"),
  rotateHint: $("rotate-hint"),
  infoModal: $("info-modal"),
  infoPanel: $("info-panel"),
  infoPrev: $("info-prev"),
  infoNext: $("info-next"),
  infoBody: $("info-body"),
  infoLabel: $("info-label"),
  infoDot: $("info-dot"),
  infoBrand: $("info-brand"),
  infoColor: $("info-color"),
  infoProjTitle: $("info-proj-title"),
  infoProjDesc: $("info-proj-desc"),
  infoTag: $("info-tag"),
  infoClose: $("info-close"),
  sprayStamp: $("spray-stamp"),
  sprayStampShape: $("spray-stamp-shape"),
  infoHero: $("info-hero"),
  infoText: $("info-text"),
  infoGallery: $("info-gallery"),
  infoLinks: $("info-links"),
  lightbox: $("lightbox"),
  lightboxImg: $("lightbox-img"),
  lightboxClose: $("lightbox-close"),
  lightboxPrev: $("lightbox-prev"),
  lightboxNext: $("lightbox-next"),
  lightboxCount: $("lightbox-count"),
  caption: $("focus-caption"),
  captionDot: $("caption-dot"),
  captionTitle: $("caption-title"),
  captionOpen: $("caption-open"),
  captionPrev: $("caption-prev"),
  captionNext: $("caption-next"),
};

// Le lien EMAIL est reconstitué ici plutôt qu'écrit dans index.html (anti-spam).
const emailLink = $("email-link");
if (emailLink) emailLink.href = `mailto:${CONTACT_EMAIL.user}@${CONTACT_EMAIL.domain}`;

// Doit correspondre à la transition d'opacité de .loading (style.css).
const LOADING_FADE_MS = 1300;

export function setLoading(isLoading) {
  if (isLoading) {
    els.loading.hidden = false;
    els.loading.classList.remove("is-hidden");
    return;
  }
  // fondu : révèle la scène (déjà en pose d'ouverture) pendant que l'intro caméra démarre
  els.loading.classList.add("is-hidden");
  setTimeout(() => {
    if (els.loading.classList.contains("is-hidden")) els.loading.hidden = true;
  }, LOADING_FADE_MS);
}

export function setError(message) {
  els.error.textContent = message || "";
  els.error.hidden = !message;
}

/** Fond de page raccord avec le fond de la scène 3D. */
export function setPageBackground(css) {
  document.body.style.background = css;
}

// ------------------------------------------------------------------ tampon spray

let stampMasks = [];
let stampRaf = null;

// Doit correspondre à la durée de l'animation CSS "sprayStampPlay" (style.css).
const STAMP_DURATION_MS = 500;
// Change de texture toutes les 3 frames : effet stroboscopique façon glitch.
const STAMP_FRAME_INTERVAL = 3;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Image introuvable : ${url}`));
    img.src = url;
  });
}

/**
 * Précalcule les textures "tampon" en data-URL normalisées : le masque CSS
 * (mask-mode: luminance) traite le clair comme visible, donc si le fond de
 * l'image est clair (encre sombre dessus), on l'inverse pour que ce soit bien
 * l'encre qui devienne le tampon visible.
 */
export async function buildStampMasks(urls) {
  const images = await Promise.all(urls.map(loadImage));
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  stampMasks = images.map((img) => {
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0);
    const corner = ctx.getImageData(2, 2, 1, 1).data;
    if ((corner[0] + corner[1] + corner[2]) / 3 > 128) {
      ctx.globalCompositeOperation = "difference";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    return canvas.toDataURL("image/webp", 0.85);
  });
  return stampMasks;
}

export function playSprayStamp(color) {
  if (!stampMasks.length) return; // pas encore chargés : on saute l'effet
  els.sprayStampShape.style.background = color;
  els.sprayStamp.classList.remove("is-playing");
  void els.sprayStamp.offsetWidth; // force le reflow pour rejouer l'animation CSS
  els.sprayStamp.classList.add("is-playing");

  if (stampRaf) cancelAnimationFrame(stampRaf);
  const start = performance.now();
  let frame = 0;
  const tick = (now) => {
    if (now - start > STAMP_DURATION_MS) {
      stampRaf = null;
      return;
    }
    if (frame % STAMP_FRAME_INTERVAL === 0) {
      const mask = `url("${stampMasks[Math.floor(Math.random() * stampMasks.length)]}")`;
      els.sprayStampShape.style.maskImage = mask;
      els.sprayStampShape.style.webkitMaskImage = mask;
    }
    frame++;
    stampRaf = requestAnimationFrame(tick);
  };
  stampRaf = requestAnimationFrame(tick);
}

// ------------------------------------------------------------------ survol

export function setHover(userData) {
  if (!userData) {
    els.hoverTag.hidden = true;
    return;
  }
  els.hoverDot.style.background = userData.spec.cap;
  els.hoverLabel.textContent = `${userData.spec.brand} — ${userData.spec.color}`;
  els.hoverTag.hidden = false;
}

// ------------------------------------------------------------------ visionneuse d'images

let lightboxImages = []; // { src, alt } des images du projet affiché
let lightboxIndex = 0;

export const isLightboxOpen = () => !els.lightbox.hidden;

/** Images que la visionneuse fait défiler ({ src, alt }), dans l'ordre de lecture. */
export function setLightboxImages(images) {
  lightboxImages = images;
}

export function openLightbox(src) {
  const i = lightboxImages.findIndex((im) => im.src === src);
  if (i < 0) return;
  lightboxIndex = i;
  showLightboxImage();
  els.lightbox.hidden = false;
  els.lightboxClose.focus({ preventScroll: true });
}

export function closeLightbox() {
  if (!isLightboxOpen()) return;
  els.lightbox.hidden = true;
  els.lightboxImg.removeAttribute("src");
}

export function stepLightbox(dir) {
  if (lightboxImages.length < 2) return;
  lightboxIndex = (lightboxIndex + dir + lightboxImages.length) % lightboxImages.length;
  showLightboxImage();
}

function showLightboxImage() {
  const { src, alt } = lightboxImages[lightboxIndex];
  els.lightboxImg.src = src;
  els.lightboxImg.alt = alt;
  const several = lightboxImages.length > 1;
  els.lightboxPrev.hidden = !several;
  els.lightboxNext.hidden = !several;
  els.lightboxCount.textContent = several ? `${lightboxIndex + 1} / ${lightboxImages.length}` : "";
}

/** Rend une image cliquable (souris + clavier) pour l'ouvrir dans la visionneuse. */
export function makeZoomable(el, src) {
  el.classList.add("is-zoomable");
  el.tabIndex = 0;
  el.setAttribute("role", "button");
  el.setAttribute("aria-label", "Agrandir l'image");
  el.dataset.zoomSrc = src;
}

els.lightboxClose.addEventListener("click", closeLightbox);
els.lightboxPrev.addEventListener("click", () => stepLightbox(-1));
els.lightboxNext.addEventListener("click", () => stepLightbox(1));
// clic sur le fond (hors image et boutons) : ferme
els.lightbox.addEventListener("click", (e) => {
  if (e.target === els.lightbox) closeLightbox();
});
// délégation : un seul écouteur pour toutes les images cliquables du panneau
els.infoPanel.addEventListener("click", (e) => {
  const el = e.target.closest(".is-zoomable");
  if (el) openLightbox(el.dataset.zoomSrc);
});
els.infoPanel.addEventListener("keydown", (e) => {
  const el = e.target.closest?.(".is-zoomable");
  if (el && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    openLightbox(el.dataset.zoomSrc);
  }
});

// ------------------------------------------------------------------ panneau projet

/** Flèches précédent / suivant : masquées s'il n'y a pas d'autre projet. */
export function setProjectNav({ prev, next }) {
  const apply = (btn, proj, word) => {
    btn.hidden = !proj;
    if (!proj) return;
    const label = `Projet ${word} : ${proj.title}`;
    btn.setAttribute("aria-label", label);
    btn.title = label;
  };
  apply(els.infoPrev, prev, "précédent");
  apply(els.infoNext, next, "suivant");
  apply(els.captionPrev, prev, "précédent");
  apply(els.captionNext, next, "suivant");
}

export function createMediaEl(item, { autoplay = false, title = "" } = {}) {
  if (item.type === "youtube") {
    const iframe = document.createElement("iframe");
    // enablejsapi : permet à mediaFocus.js de baisser le son / mettre en pause au scroll
    iframe.src = withYouTubeApi(`https://www.youtube-nocookie.com/embed/${encodeURIComponent(item.id)}`);
    iframe.dataset.ytId = item.id;
    iframe.title = title ? `Vidéo — ${title}` : "Vidéo YouTube";
    iframe.loading = "lazy";
    iframe.allow = "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen";
    // YouTube a besoin du referrer (sinon erreur 153) ; on n'envoie que l'origine du site
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    return iframe;
  }
  if (item.type === "image") {
    const img = document.createElement("img");
    img.src = item.src;
    img.loading = "lazy";
    img.decoding = "async";
    img.alt = title;
    return img;
  }
  const video = document.createElement("video");
  video.src = item.src;
  // muette seulement en lecture auto (sinon bloquée par les navigateurs) ; une vidéo
  // lancée par un clic sur « play » démarre avec le son
  video.muted = autoplay;
  video.loop = true;
  video.playsInline = true;
  video.controls = true;
  video.preload = autoplay ? "auto" : "metadata";
  video.autoplay = autoplay; // muet + inline : autorisé par les navigateurs
  return video;
}

/**
 * Vide les médias du panneau. Indispensable à la fermeture : un panneau masqué
 * laissait tourner les iframes YouTube (avec le son) et continuer les
 * téléchargements vidéo Dropbox en arrière-plan.
 */
function clearMedia() {
  for (const container of [els.infoHero, els.infoGallery]) {
    container.querySelectorAll("video").forEach((v) => {
      v.pause();
      v.removeAttribute("src");
      v.load();
    });
    container.replaceChildren();
  }
}

export function setSelected(userData) {
  const has = !!userData;
  els.rotateHint.hidden = !has;
  els.dragHint.hidden = has || !SHOW_HINT;
  if (PROJECT_VIEW === "page") setCaption(userData);
  else setPanel(userData);
}

// ------------------------------------------------------------------ légende (mode "page")

/** Légende sous la bombe sortie : nom du projet + lien vers sa page (pas le nom de la bombe). */
function setCaption(userData) {
  els.caption.hidden = !userData;
  if (!userData) return;
  const s = userData.spec;
  const proj = PROJECTS[s.project];
  playSprayStamp(s.cap);
  els.captionDot.style.background = s.cap;
  els.captionTitle.textContent = proj ? proj.title : "Projet à venir";
  els.captionOpen.hidden = !proj;
  els.captionOpen.href = proj ? `#/projet/${encodeURIComponent(s.project)}` : "#";
  els.caption.classList.remove("is-entering");
  void els.caption.offsetWidth; // rejoue le fondu à chaque projet
  els.caption.classList.add("is-entering");
}

// ------------------------------------------------------------------ ancien panneau (mode "panel")

function setPanel(userData) {
  const has = !!userData;
  els.infoModal.hidden = !has;
  clearMedia();
  closeLightbox();
  lightboxImages = [];
  els.infoLabel.classList.remove("is-zoomable");
  els.infoLabel.removeAttribute("tabindex");
  els.infoLabel.setAttribute("role", "img");
  if (!has) return;

  const s = userData.spec;
  playSprayStamp(s.cap);
  els.infoDot.style.background = s.cap;
  els.infoBrand.textContent = s.brand;
  els.infoColor.textContent = s.color;
  els.infoTag.textContent = s.brand;

  const proj = PROJECTS[s.project];
  // visuel du projet s'il en a un, sinon l'étiquette de la bombe elle-même
  els.infoLabel.style.backgroundImage = `url(${JSON.stringify((proj && proj.label) || userData.label)})`;
  els.infoProjTitle.textContent = proj ? proj.title : "Projet à venir";
  els.infoProjDesc.textContent = proj ? proj.desc : PROJECT_DESC;
  els.infoBody.scrollTop = 0;
  // petit fondu du contenu à chaque changement de projet (flèches)
  els.infoPanel.classList.remove("is-entering");
  void els.infoPanel.offsetWidth;
  els.infoPanel.classList.add("is-entering");
  if (!proj) {
    els.infoText.replaceChildren();
    els.infoLinks.replaceChildren();
    return;
  }

  // images du projet, dans l'ordre de lecture, sans doublon (la visionneuse les fait défiler)
  const addImage = (src) => {
    if (src && !lightboxImages.some((im) => im.src === src)) lightboxImages.push({ src, alt: proj.title });
  };
  if (proj.label) {
    addImage(proj.label);
    makeZoomable(els.infoLabel, proj.label);
  }

  if (proj.hero) {
    const hero = createMediaEl(proj.hero, { autoplay: true, title: proj.title });
    if (proj.hero.type === "image") {
      addImage(proj.hero.src);
      makeZoomable(hero, proj.hero.src);
    }
    els.infoHero.appendChild(hero);
  }

  els.infoText.replaceChildren(
    ...(proj.body || []).map((para) => {
      const p = document.createElement("p");
      p.textContent = para;
      return p;
    })
  );

  (proj.gallery || []).forEach((item) => {
    const el = createMediaEl(item, { title: proj.title });
    if (item.type === "image") {
      addImage(item.src);
      makeZoomable(el, item.src);
    }
    els.infoGallery.appendChild(el);
  });

  els.infoLinks.replaceChildren(
    ...(proj.links || []).map((link) => {
      const a = document.createElement("a");
      a.href = link.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = link.label;
      return a;
    })
  );
}
