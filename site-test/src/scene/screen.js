// Écran de prévisualisation : l'écran de la télé de decor.glb (objet
// "TV_Ecran"), ou à défaut un plan provisoire à droite de l'armoire.
//
// Deux couches superposées :
//   - fond : neige animée, ou la vidéo du projet survolé ;
//   - calque : les visuels de sources/textures/tv (PNG transparents 1600×1215)
//     ou le bandeau titre généré en Open Sans pour les projets sans vidéo.
//
//   état          fond     calque
//   repos         neige    NO SIGNAL
//   chargement    neige    LOADING…
//   lecture       vidéo    PLAY (logo)
//   sans aperçu   neige    bandeau titre + "PAS D'APERÇU"
//   à venir       neige    bandeau titre + "BIENTÔT"
//   erreur        neige    NO SIGNAL
// Réglages : SCREEN (config.js).

import * as THREE from "three";

// Mise en page du bandeau titre, relevée sur "TITRE PROJET.png" (gabarit 1600×1215).
const TITLE = {
  w: 1600,
  h: 1215,
  box: { x0: 108, y0: 432, x1: 1491, y1: 782 },
  boxColor: "#000300",
  textColor: "#ffffff",
  font: '"Open Sans", Helvetica, Arial, sans-serif',
  size: 118, // Open Sans Bold 118 px
  minSize: 56,
  padding: 90, // marge intérieure gauche/droite du texte dans le bandeau
  subSize: 40,
};

/**
 * Les liens Dropbox "www.dropbox.com/…?raw=1" sont refusés comme texture WebGL
 * (pas d'en-têtes CORS) ; la même vidéo servie par dl.dropboxusercontent.com
 * les a. On convertit donc à la volée.
 */
export function corsFriendlyUrl(url) {
  try {
    const u = new URL(url);
    if (u.hostname === "www.dropbox.com" || u.hostname === "dropbox.com") {
      u.hostname = "dl.dropboxusercontent.com";
      u.searchParams.delete("raw");
      u.searchParams.delete("dl");
    }
    return u.toString();
  } catch {
    return url;
  }
}

/** Vidéo à montrer pour un projet : `preview` si défini, sinon la vidéo principale, sinon la 1re de la galerie. */
export function previewVideoOf(project) {
  if (!project) return null;
  if (project.preview) return project.preview;
  const media = [project.hero, ...(project.gallery || [])].find((m) => m && m.type === "video");
  return media ? media.src : null;
}

/** Titre affiché sur la télé : `screenTitle` si défini, sinon la partie avant " — ". */
const screenTitleOf = (project) => (project.screenTitle || project.title.split(" — ")[0]).toUpperCase();

export function createPreviewScreen({ scene, box, lookAt, cfg, mesh = null }) {
  const gltfUV = !!mesh; // UV glTF : textures sans retournement vertical

  // Proportions de l'écran : celles de la télé (UV 0..1, image à l'endroit),
  // sinon celles du plan provisoire.
  let W = cfg.width;
  let H = cfg.height;
  if (mesh) {
    mesh.updateWorldMatrix(true, false);
    const size = new THREE.Box3().setFromObject(mesh).getSize(new THREE.Vector3());
    W = Math.hypot(size.x, size.z);
    H = size.y;
  }
  const screenAspect = W / H;

  const prepare = (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = !gltfUV;
    tex.anisotropy = 4;
    return tex;
  };

  // ---- fond : neige animée (basse résolution, pixels nets) ----------------------------
  const noiseCanvas = document.createElement("canvas");
  noiseCanvas.width = 192;
  noiseCanvas.height = Math.round(192 / screenAspect);
  const nctx = noiseCanvas.getContext("2d");
  const noiseTex = prepare(new THREE.CanvasTexture(noiseCanvas));
  noiseTex.magFilter = THREE.NearestFilter;
  const noiseImg = nctx.createImageData(noiseCanvas.width, noiseCanvas.height); // réutilisée à chaque image
  const noisePx = new Uint32Array(noiseImg.data.buffer);
  const drawNoise = () => {
    for (let i = 0; i < noisePx.length; i++) {
      const v = (Math.random() * 150) | 0;
      noisePx[i] = 0xff000000 | (v << 16) | (v << 8) | v; // gris opaque (ABGR)
    }
    nctx.putImageData(noiseImg, 0, 0);
    noiseTex.needsUpdate = true;
  };
  drawNoise();

  // ---- fond : vidéo ----------------------------------------------------------------------
  const video = document.createElement("video");
  video.crossOrigin = "anonymous"; // indispensable pour l'utiliser comme texture
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.preload = "auto";
  const videoTex = prepare(new THREE.VideoTexture(video));

  // ---- calques : visuels fournis + bandeau titre généré --------------------------------------
  const loader = new THREE.TextureLoader();
  const overlays = {};
  for (const [key, url] of Object.entries(cfg.overlays || {})) {
    overlays[key] = prepare(loader.load(url));
  }
  const titleCanvas = document.createElement("canvas");
  titleCanvas.width = TITLE.w;
  titleCanvas.height = TITLE.h;
  const titleTex = prepare(new THREE.CanvasTexture(titleCanvas));
  const fontReady = document.fonts ? document.fonts.load(`700 ${TITLE.size}px ${TITLE.font}`).catch(() => {}) : Promise.resolve();

  const drawTitle = (title, sub) => {
    const ctx = titleCanvas.getContext("2d");
    const { box: b } = TITLE;
    ctx.clearRect(0, 0, TITLE.w, TITLE.h);
    ctx.fillStyle = TITLE.boxColor;
    ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);

    // taille : celle du gabarit, réduite si le titre est trop long, puis 2 lignes en dernier recours
    const maxW = b.x1 - b.x0 - 2 * TITLE.padding;
    const setFont = (s) => (ctx.font = `700 ${s}px ${TITLE.font}`);
    let size = TITLE.size;
    let lines = [title];
    setFont(size);
    while (ctx.measureText(title).width > maxW && size > TITLE.size * 0.7) setFont((size -= 2));
    if (ctx.measureText(title).width > maxW) {
      const words = title.split(" ");
      let best = [title];
      let bestW = Infinity;
      for (let k = 1; k < words.length; k++) {
        const pair = [words.slice(0, k).join(" "), words.slice(k).join(" ")];
        const w = Math.max(...pair.map((l) => ctx.measureText(l).width));
        if (w < bestW) [best, bestW] = [pair, w];
      }
      // un séparateur " - " / " — " dans le titre fait une coupure naturelle (sans le tiret)
      const sep = title.match(/^(.+?)\s[-—–]\s(.+)$/);
      lines = sep ? [sep[1], sep[2]] : best;
      while (Math.max(...lines.map((l) => ctx.measureText(l).width)) > maxW && size > TITLE.minSize) setFont((size -= 2));
    }

    // bloc vertical centré dans le bandeau (hauteur de capitale ≈ 0,714 × taille en Open Sans)
    const cap = size * 0.714;
    const lineGap = size * 0.28;
    const subCap = sub ? TITLE.subSize * 0.714 : 0;
    const subGap = sub ? size * 0.38 : 0;
    const blockH = lines.length * cap + (lines.length - 1) * lineGap + subGap + subCap;
    let y = (b.y0 + b.y1) / 2 - blockH / 2 - size * 0.085; // léger décalage relevé sur le gabarit
    const cx = (b.x0 + b.x1) / 2;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = TITLE.textColor;
    lines.forEach((line, i) => {
      y += cap + (i ? lineGap : 0);
      ctx.fillText(line, cx, y);
    });
    if (sub) {
      ctx.font = `700 ${TITLE.subSize}px ${TITLE.font}`;
      if ("letterSpacing" in ctx) ctx.letterSpacing = "6px";
      ctx.globalAlpha = 0.7;
      ctx.fillText(sub, cx, y + subGap + subCap);
      ctx.globalAlpha = 1;
      if ("letterSpacing" in ctx) ctx.letterSpacing = "0px";
    }
    titleTex.needsUpdate = true;
  };

  // ---- maillages : fond + calque juste devant -------------------------------------------------
  const baseMat = new THREE.MeshBasicMaterial({ map: noiseTex, toneMapped: false }); // l'écran "émet" sa lumière
  const overlayMat = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  let group;
  let surface;
  if (mesh) {
    mesh.material = baseMat;
    const overlay = new THREE.Mesh(mesh.geometry, overlayMat);
    overlay.renderOrder = 2;
    mesh.add(overlay);
    group = surface = mesh;
  } else {
    group = new THREE.Group();
    group.name = "preview-screen";
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, H + 0.24, 0.16), new THREE.MeshBasicMaterial({ color: "#14171b" }));
    frame.position.z = -0.09;
    group.add(frame);
    surface = new THREE.Mesh(new THREE.PlaneGeometry(W, H), baseMat);
    surface.position.z = 0.001;
    const overlay = new THREE.Mesh(new THREE.PlaneGeometry(W, H), overlayMat);
    overlay.position.z = 0.002;
    group.add(surface, overlay);
    group.position.set(box.max.x + cfg.gap + W / 2, cfg.y, cfg.z);
    if (lookAt) group.lookAt(lookAt.x, cfg.y, lookAt.z);
    scene.add(group);
  }

  // Vidéo ajustée sans déformation : sur la télé, elle remplit l'écran
  // (recadrage, comme un vrai téléviseur) ; sur le plan provisoire, bandes noires.
  const fitVideo = (aspect) => {
    videoTex.repeat.set(1, 1);
    videoTex.offset.set(0, 0);
    if (!mesh) {
      if (!aspect) surface.scale.set(1, 1, 1);
      else if (aspect > screenAspect) surface.scale.set(1, screenAspect / aspect, 1);
      else surface.scale.set(aspect / screenAspect, 1, 1);
      return;
    }
    if (aspect > screenAspect) {
      videoTex.repeat.x = screenAspect / aspect;
      videoTex.offset.x = (1 - videoTex.repeat.x) / 2;
    } else if (aspect) {
      videoTex.repeat.y = aspect / screenAspect;
      videoTex.offset.y = (1 - videoTex.repeat.y) / 2;
    }
  };

  // ---- états ----------------------------------------------------------------------------------
  let current = null; // url de la vidéo en cours
  let idleTimer = null;
  let showingVideo = false;

  const setLayers = (base, overlay) => {
    showingVideo = base === videoTex;
    baseMat.map = base;
    baseMat.needsUpdate = true;
    overlayMat.map = overlay || null;
    overlayMat.visible = !!overlay;
    overlayMat.needsUpdate = true;
    if (!showingVideo) fitVideo(null);
  };
  const showIdle = () => setLayers(noiseTex, overlays.noSignal);

  video.addEventListener("playing", () => {
    if (!current) return;
    setLayers(videoTex, overlays.play);
    fitVideo(video.videoWidth / video.videoHeight);
  });
  video.addEventListener("error", () => {
    if (!current) return;
    console.warn("Vidéo de prévisualisation non chargée :", current);
    current = null; // le prochain survol de la même bombe retente le chargement
    showIdle();
  });
  const playVideo = () =>
    video.play().catch((e) => {
      // AbortError : la source a changé entre-temps (survol d'une autre bombe), rien d'anormal
      if (e.name !== "AbortError") console.warn("Lecture vidéo refusée :", e.name);
    });

  // Survol rapide d'une bombe à l'autre : on attend un peu avant de lancer le
  // téléchargement, sinon chaque bombe balayée démarrait (puis annulait) une vidéo.
  const LOAD_DELAY_MS = 180;
  let loadTimer = null;

  const stopVideo = () => {
    clearTimeout(loadTimer);
    video.pause();
    video.removeAttribute("src");
    video.load(); // stoppe le téléchargement en cours
  };

  /** Lance la prévisualisation d'un projet (ou affiche son titre s'il n'a pas de vidéo). */
  const play = (project) => {
    clearTimeout(idleTimer);
    if (!project) {
      idle(); // projet absent de PROJECTS : ne pas laisser tourner la vidéo précédente
      return;
    }
    const src = previewVideoOf(project);
    if (!src) {
      if (current) stopVideo(); // coupe aussi le téléchargement de la vidéo précédente
      current = null;
      const sub = project.comingSoon ? "BIENTÔT" : "PAS D'APERÇU";
      fontReady.then(() => {
        if (current) return; // entre-temps, un projet avec vidéo a été survolé
        drawTitle(screenTitleOf(project), sub);
        setLayers(noiseTex, titleTex);
      });
      return;
    }
    const url = corsFriendlyUrl(src);
    if (url === current) {
      // (si le chargement est encore en attente, le minuteur s'en occupe)
      if (video.paused && video.getAttribute("src")) playVideo();
      return;
    }
    current = url;
    setLayers(noiseTex, overlays.loading);
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      if (current !== url) return;
      video.src = url;
      playVideo();
    }, LOAD_DELAY_MS);
  };

  /** Retour à "NO SIGNAL" après un court délai (évite de clignoter en passant d'une bombe à l'autre). */
  const idle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      current = null;
      stopVideo();
      showIdle();
    }, cfg.idleDelay * 1000);
  };

  showIdle();

  let acc = 0;
  return {
    group,
    play,
    idle,
    materials: [baseMat, overlayMat], // réglage de luminosité "ecran" (BRIGHTNESS)
    update(dt) {
      if (showingVideo) return;
      acc += dt;
      if (acc > 1 / 15) {
        acc = 0;
        drawNoise(); // neige animée à ~15 i/s
      }
    },
  };
}
