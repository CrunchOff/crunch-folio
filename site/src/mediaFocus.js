// Vidéos de la page projet : une seule joue avec le son à la fois, et une vidéo
// qui sort de l'écran (scroll) baisse le son en fondu puis se met en pause.
//  - <video> : fondu sur `volume`, puis pause. Une vidéo muette (boucle d'ambiance,
//    comme la vidéo principale en lecture auto) reprend quand elle revient à l'écran ;
//    une vidéo écoutée avec le son reste en pause (on ne relance pas le son tout seul).
//  - YouTube : pilotée par postMessage (paramètre enablejsapi=1, sans script externe,
//    donc rien à ajouter à la CSP). Le lecteur nous envoie son état et son volume.

const FADE_MS = 600;
/** Avancement 0 → 1 du fondu (l'horodatage de requestAnimationFrame peut précéder t0). */
const progress = (now, t0) => Math.min(1, Math.max(0, (now - t0) / FADE_MS));
const VISIBLE_RATIO = 0.35; // en dessous, la vidéo est considérée comme hors écran
const YT_ORIGIN = "https://www.youtube-nocookie.com"; // celle des iframes (ui.js)
const YT_ORIGINS = [YT_ORIGIN, "https://www.youtube.com"];
const YT_PLAYING = 1;

let observer = null;
// vidéos vues à l'écran au moins une fois : seules celles-ci baissent quand elles
// en sortent (au rendu, la page est encore masquée et tout paraît « hors écran »)
let seen = new WeakSet();
let ytState = new Map(); // iframe → { playing, volume }
let messageListenerOn = false;

/** Ajoute l'API postMessage à une URL d'intégration YouTube. */
export function withYouTubeApi(url) {
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
}

// ------------------------------------------------------------------ <video>

function fadeVideoOut(video) {
  if (video.paused || video._fading) return;
  const muted = video.muted || video.volume === 0;
  video.dataset.autoPaused = muted ? "muted" : "sound";
  if (muted) {
    video.pause();
    return;
  }
  const start = video.volume;
  const t0 = performance.now();
  video._fading = true;
  const step = (now) => {
    const k = progress(now, t0);
    video.volume = start * (1 - k) * (1 - k); // ease-out : la baisse s'entend surtout au début
    if (k < 1 && !video.paused) return requestAnimationFrame(step);
    video.pause();
    video.volume = start; // volume d'origine pour la prochaine lecture
    video._fading = false;
  };
  requestAnimationFrame(step);
}

function onVideoVisible(video) {
  if (video.dataset.autoPaused === "muted") video.play().catch(() => {});
  delete video.dataset.autoPaused;
}

// ------------------------------------------------------------------ YouTube

function ytCommand(iframe, func, args = []) {
  iframe.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), YT_ORIGIN);
}

function ytListen(iframe) {
  // demande au lecteur de nous envoyer son état (infoDelivery)
  iframe.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: iframe.dataset.ytId }), YT_ORIGIN);
}

function onYouTubeMessage(e) {
  if (!YT_ORIGINS.includes(e.origin)) return;
  let data;
  try {
    data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
  } catch {
    return;
  }
  const iframe = [...ytState.keys()].find((f) => f.contentWindow === e.source);
  if (!iframe || !data || !data.info) return;
  const s = ytState.get(iframe);
  if (typeof data.info.playerState === "number") {
    const wasPlaying = s.playing;
    s.playing = data.info.playerState === YT_PLAYING;
    if (s.playing && !wasPlaying) pauseOthers(iframe);
  }
  if (typeof data.info.volume === "number" && !s.fading) s.volume = data.info.volume;
}

function fadeYouTubeOut(iframe) {
  const s = ytState.get(iframe);
  if (!s || !s.playing || s.fading) return;
  const start = s.volume ?? 100;
  const t0 = performance.now();
  s.fading = true;
  const step = (now) => {
    const k = progress(now, t0);
    ytCommand(iframe, "setVolume", [Math.round(start * (1 - k) * (1 - k))]);
    if (k < 1) return requestAnimationFrame(step);
    ytCommand(iframe, "pauseVideo");
    ytCommand(iframe, "setVolume", [start]);
    s.fading = false;
  };
  requestAnimationFrame(step);
}

// ------------------------------------------------------------------ commun

function fadeOut(media) {
  if (media.tagName === "VIDEO") fadeVideoOut(media);
  else fadeYouTubeOut(media);
}

/** Une vidéo démarre : les autres qui jouent avec le son baissent et se mettent en pause. */
function pauseOthers(current) {
  for (const media of watched()) {
    if (media === current) continue;
    if (media.tagName === "VIDEO" && (media.muted || media.volume === 0)) continue;
    fadeOut(media);
  }
}

let watchedRoot = null;
const watched = () => (watchedRoot ? watchedRoot.querySelectorAll("video, iframe[data-yt-id]") : []);

function onPlay(e) {
  if (e.target.tagName !== "VIDEO") return;
  delete e.target.dataset.autoPaused;
  if (!e.target.muted && e.target.volume > 0) pauseOthers(e.target);
}

function onVolumeChange(e) {
  // son activé sur une vidéo déjà lancée : les autres se taisent
  const v = e.target;
  if (v.tagName === "VIDEO" && !v.paused && !v.muted && v.volume > 0 && !v._fading) pauseOthers(v);
}

/** Surveille les vidéos de `root` (à rappeler après chaque rendu de la page projet). */
export function watchMedia(root) {
  unwatchMedia();
  watchedRoot = root;
  if (!messageListenerOn) {
    window.addEventListener("message", onYouTubeMessage);
    messageListenerOn = true;
  }
  root.addEventListener("play", onPlay, true); // play / volumechange ne remontent pas : capture
  root.addEventListener("volumechange", onVolumeChange, true);
  observer = new IntersectionObserver(
    (entries) => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio >= VISIBLE_RATIO) {
          seen.add(target);
          if (target.tagName === "VIDEO") onVideoVisible(target);
        } else if (seen.has(target)) {
          fadeOut(target);
        }
      }
    },
    { threshold: [0, VISIBLE_RATIO, 1] }
  );
  for (const media of watched()) {
    if (media.tagName === "IFRAME") {
      ytState.set(media, { playing: false, volume: 100 });
      media.addEventListener("load", () => ytListen(media));
    }
    observer.observe(media);
  }
}

export function unwatchMedia() {
  observer?.disconnect();
  observer = null;
  if (watchedRoot) {
    watchedRoot.removeEventListener("play", onPlay, true);
    watchedRoot.removeEventListener("volumechange", onVolumeChange, true);
  }
  watchedRoot = null;
  ytState = new Map();
  seen = new WeakSet();
}
