// Lecteur de musique « CRUNCH·POD » : baladeur MP3 en surimpression (HTML/CSS),
// ouvert par le bouton « Musique » du pied de page. Écran LCD avec titre défilant,
// visualiseur, barre de progression ; molette type iPod (menu, précédent, suivant,
// muet, lecture) ; onglet « VST » qui liste les plugins gratuits.
// Contenu : music.js. Style : css/player.css. Aucune lecture automatique : le son ne
// démarre qu'au clic (les navigateurs bloquent l'audio sans geste de l'utilisateur).

import { TRACKS, VSTS } from "./music.js";
import { createViz } from "./player-viz.js";

const STORAGE_KEY = "crunchfolio.player";
const DEFAULT_VOLUME = 0.7;
const SEEK_STEPS = 1000; // résolution du curseur de position
const PREV_RESTART_S = 3; // « précédent » après 3 s : revient au début du morceau

const ICONS = {
  prev: '<path d="M6 5v14M19 5l-10 7 10 7z" />',
  next: '<path d="M18 5v14M5 5l10 7-10 7z" />',
  play: '<path d="M8 5l12 7-12 7z" />',
  pause: '<path d="M7 5h4v14H7zM14 5h4v14h-4z" />',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16 9a4 4 0 010 6" fill="none" />',
  muted: '<path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16 9l5 6M21 9l-5 6" fill="none" />',
};

const svg = (name) =>
  `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${ICONS[name]}</svg>`;

const TEMPLATE = `
<div class="player__device" role="region" aria-label="Lecteur de musique">
  <div class="player__top">
    <span class="player__brand">CRUNCH·POD</span>
    <span class="player__rec" aria-hidden="true">● REC</span>
    <button class="player__close" type="button" data-act="close" aria-label="Fermer le lecteur (Échap)">✕</button>
  </div>
  <div class="player__screen">
    <div class="player__tabs">
      <button type="button" class="player__tab" data-tab="music" aria-pressed="true">Musique</button>
      <button type="button" class="player__tab" data-tab="vst" aria-pressed="false">VST gratuits</button>
    </div>
    <div class="player__view" data-view="music">
      <div class="player__marquee"><span class="player__title" aria-live="polite"></span></div>
      <div class="player__meta"><span class="player__artist"></span><span class="player__count"></span></div>
      <canvas class="player__viz" aria-hidden="true"></canvas>
      <input class="player__seek" type="range" min="0" max="${SEEK_STEPS}" value="0" step="1" aria-label="Position dans le morceau">
      <div class="player__times"><span class="player__cur">0:00</span><span class="player__dur">0:00</span></div>
    </div>
    <div class="player__view" data-view="vst" hidden>
      <ul class="player__vsts"></ul>
    </div>
  </div>
  <div class="player__wheel">
    <button type="button" class="player__wbtn player__wbtn--menu" data-act="menu" aria-label="Changer d'écran : Musique / VST">MENU</button>
    <button type="button" class="player__wbtn player__wbtn--prev" data-act="prev" aria-label="Morceau précédent">${svg("prev")}</button>
    <button type="button" class="player__wbtn player__wbtn--next" data-act="next" aria-label="Morceau suivant">${svg("next")}</button>
    <button type="button" class="player__wbtn player__wbtn--mute" data-act="mute" aria-label="Couper le son" aria-pressed="false">${svg("sound")}</button>
    <button type="button" class="player__center" data-act="play" aria-label="Lecture">${svg("play")}</button>
  </div>
  <label class="player__vol"><span>VOL</span><input type="range" min="0" max="100" step="1" aria-label="Volume"></label>
</div>`;

// ---- préférences (volume / muet) -------------------------------------------------

function loadPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const volume = Number.isFinite(p.volume) ? Math.min(1, Math.max(0, p.volume)) : DEFAULT_VOLUME;
    return { volume, muted: p.muted === true };
  } catch {
    return { volume: DEFAULT_VOLUME, muted: false }; // stockage bloqué ou valeur corrompue
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    /* navigation privée / stockage plein : le réglage reste valable pour la session */
  }
}

const formatTime = (s) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

// seuls les liens https:// (ou relatifs au site) sont affichés comme liens
function safeUrl(url) {
  if (typeof url !== "string" || !url) return null;
  try {
    const u = new URL(url, location.href);
    return u.protocol === "https:" || u.origin === location.origin ? u.href : null;
  } catch {
    return null;
  }
}

function renderVsts(list) {
  const items = VSTS.map((v) => {
    const li = document.createElement("li");
    li.className = "player__vst";
    const name = Object.assign(document.createElement("div"), { className: "player__vst-name", textContent: v.name });
    const fmt = Object.assign(document.createElement("div"), { className: "player__vst-fmt", textContent: v.format });
    const desc = Object.assign(document.createElement("p"), { className: "player__vst-desc", textContent: v.desc });
    const href = safeUrl(v.url);
    const link = href
      ? Object.assign(document.createElement("a"), { href, target: "_blank", rel: "noopener noreferrer", textContent: "Télécharger ↓" })
      : Object.assign(document.createElement("span"), { textContent: "Lien à venir" });
    link.className = href ? "player__vst-link" : "player__vst-link is-soon";
    li.append(name, fmt, desc, link);
    return li;
  });
  list.replaceChildren(...items);
}

// ---- lecteur -----------------------------------------------------------------------

export function initPlayer() {
  const root = document.getElementById("player");
  const toggle = document.getElementById("player-toggle");
  if (!root || !toggle || !TRACKS.length) return;

  root.innerHTML = TEMPLATE;
  const q = (sel) => root.querySelector(sel);
  const ui = {
    device: q(".player__device"), title: q(".player__title"), artist: q(".player__artist"),
    count: q(".player__count"), seek: q(".player__seek"), cur: q(".player__cur"), dur: q(".player__dur"),
    play: q('[data-act="play"]'), mute: q('[data-act="mute"]'), vol: q(".player__vol input"),
  };
  const viz = createViz(q(".player__viz"));
  renderVsts(q(".player__vsts"));

  const audio = new Audio();
  audio.preload = "none"; // rien n'est téléchargé avant le premier clic sur lecture
  let prefs = loadPrefs();
  let index = 0;
  let graph = null; // { ctx, gain, analyser } créé au premier clic sur lecture
  let seeking = false;

  function ensureGraph() {
    if (graph) return graph;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const source = ctx.createMediaElementSource(audio);
      const analyser = Object.assign(ctx.createAnalyser(), { fftSize: 128, smoothingTimeConstant: 0.75 });
      const gain = ctx.createGain();
      source.connect(analyser);
      source.connect(gain).connect(ctx.destination);
      graph = { ctx, gain, analyser };
    } catch (e) {
      console.warn("Lecteur : Web Audio indisponible, visualiseur désactivé.", e);
      graph = { ctx: null, gain: null, analyser: null };
    }
    applyVolume();
    return graph;
  }

  function applyVolume() {
    const v = prefs.muted ? 0 : prefs.volume;
    if (graph?.gain) {
      graph.gain.gain.value = v;
      audio.volume = 1;
    } else {
      audio.volume = v;
    }
    ui.vol.value = String(Math.round(prefs.volume * 100));
    ui.mute.setAttribute("aria-pressed", String(prefs.muted));
    ui.mute.setAttribute("aria-label", prefs.muted ? "Remettre le son" : "Couper le son");
    ui.mute.innerHTML = svg(prefs.muted ? "muted" : "sound");
  }

  function setPrefs(next) {
    prefs = { ...prefs, ...next };
    savePrefs(prefs);
    applyVolume();
  }

  function showTrack() {
    const t = TRACKS[index];
    ui.title.textContent = t.title;
    ui.artist.textContent = t.artist || "";
    ui.count.textContent = `${index + 1}/${TRACKS.length}`;
    ui.seek.value = "0";
    ui.cur.textContent = "0:00";
    ui.dur.textContent = "0:00";
  }

  function loadTrack(i, autoplay) {
    index = (i + TRACKS.length) % TRACKS.length;
    audio.src = TRACKS[index].src;
    showTrack();
    if (autoplay) play();
  }

  function play() {
    const { ctx } = ensureGraph();
    if (!audio.src) audio.src = TRACKS[index].src;
    ctx?.resume().catch(() => {});
    audio.play().catch((e) => {
      if (e?.name === "AbortError") return; // lecture interrompue par un changement de morceau
      console.warn("Lecteur : lecture impossible.", e);
      ui.title.textContent = "Lecture impossible — " + TRACKS[index].title;
    });
  }

  function prev() {
    if (audio.currentTime > PREV_RESTART_S) audio.currentTime = 0;
    else loadTrack(index - 1, !audio.paused);
  }

  function setTab(tab) {
    root.querySelectorAll(".player__tab").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === tab)));
    root.querySelectorAll(".player__view").forEach((v) => (v.hidden = v.dataset.view !== tab));
  }

  function setOpen(open) {
    root.classList.toggle("is-open", open);
    ui.device.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) ui.play.focus({ preventScroll: true });
  }

  function onPlayState() {
    const playing = !audio.paused;
    ui.play.innerHTML = svg(playing ? "pause" : "play");
    ui.play.setAttribute("aria-label", playing ? "Pause" : "Lecture");
    toggle.classList.toggle("is-playing", playing);
    root.classList.toggle("is-playing", playing);
    if (playing) viz.start(graph?.analyser || null);
    else viz.stop();
  }

  function onTime() {
    ui.cur.textContent = formatTime(audio.currentTime);
    ui.dur.textContent = formatTime(audio.duration);
    if (!seeking && audio.duration) ui.seek.value = String(Math.round((audio.currentTime / audio.duration) * SEEK_STEPS));
  }

  const actions = {
    play: () => (audio.paused ? play() : audio.pause()),
    prev,
    next: () => loadTrack(index + 1, !audio.paused),
    mute: () => setPrefs({ muted: !prefs.muted }),
    menu: () => setTab(root.querySelector('[data-view="music"]').hidden ? "music" : "vst"),
    close: () => {
      setOpen(false);
      toggle.focus({ preventScroll: true });
    },
  };

  root.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.tab) setTab(btn.dataset.tab);
    else actions[btn.dataset.act]?.();
  });
  // Échap ferme le lecteur ; ← / → restent dans le lecteur (sinon ils changent de projet)
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape") actions.close();
    if (e.key === "Escape" || e.key === "ArrowLeft" || e.key === "ArrowRight") e.stopPropagation();
  });
  toggle.addEventListener("click", () => setOpen(ui.device.hidden));

  ui.vol.addEventListener("input", () => setPrefs({ volume: Number(ui.vol.value) / 100, muted: false }));
  ui.seek.addEventListener("input", () => {
    seeking = true;
    if (audio.duration) ui.cur.textContent = formatTime((Number(ui.seek.value) / SEEK_STEPS) * audio.duration);
  });
  ui.seek.addEventListener("change", () => {
    seeking = false;
    if (audio.duration) audio.currentTime = (Number(ui.seek.value) / SEEK_STEPS) * audio.duration;
  });

  audio.addEventListener("play", onPlayState);
  audio.addEventListener("pause", onPlayState);
  audio.addEventListener("timeupdate", onTime);
  audio.addEventListener("loadedmetadata", onTime);
  audio.addEventListener("ended", () => loadTrack(index + 1, true));
  audio.addEventListener("error", () => {
    if (!audio.src) return;
    console.warn("Lecteur : fichier audio illisible :", TRACKS[index].src);
    ui.title.textContent = "Fichier introuvable — " + TRACKS[index].title;
  });

  showTrack();
  applyVolume();
  viz.stop();
  setOpen(false);
}
