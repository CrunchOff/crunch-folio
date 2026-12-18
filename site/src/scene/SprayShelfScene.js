// Scène "Boutique Spray 3D" : orchestre le chargement, la construction du rayon,
// le post-traitement VHS, les interactions (survol / clic / drag) et la boucle
// d'animation. Usage : `await new SprayShelfScene(mountEl).init()` (voir main.js).

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

import {
  TEX,
  MODELS,
  STAMP_TEXTURES,
  CAM_DEFAULTS,
  FX_DEFAULTS,
  FOCUS_DEFAULTS,
  FOCUS_PORTRAIT,
  LIGHT_DEFAULTS,
  MATERIAL_DEFAULTS,
  BG_DEFAULTS,
  BOOT_DEFAULTS,
  OSCILLATION_DEFAULTS,
  AUTO_ROTATE,
  DECOR,
  BRIGHTNESS,
  SCREEN,
  GRADE_DEFAULTS,
} from "../config.js";
import { buildDecor } from "./decor.js";
import { createPreviewScreen } from "./screen.js";
import { PROJECTS } from "../projects.js";
import { getCatalog } from "../catalog.js";
import { setLoading, setError, setHover, setSelected, setProjectNav, buildStampMasks, setPageBackground } from "../ui.js";
import { VhsPostFx } from "./postfx.js";
import { setupBackground, setupLights } from "./environment.js";
import { TOON_STYLE, createToonGradient, createOutlineMaterial, addOutline, applyStyle, setPbr } from "./materials.js";
import { normalizeRack, detectShelfRows, createSprayPrototype, populateShelf } from "./shelf.js";

const { damp, lerp } = THREE.MathUtils;

// Le matériau GLTF de l'armoire n'a pas de couleur exploitable en toon (son gris
// venait de la réponse PBR) : sans cette teinte, il rendrait presque blanc.
const RACK_TOON_COLOR = "#9a9a9a";
const HOVER_SCALE = 1.07;
// Distance mini des contrôles orbit. Levée (avec la distance maxi) pendant le gros plan : sinon elle repousse
// la caméra et les réglages de cadrage (FOCUS_DEFAULTS) ne font plus ce qu'ils disent.
const ORBIT_MIN_DISTANCE = 3.5;
const HOVER_LAMBDA = 17; // ≈ l'ancien lerp(0.25) par frame à 60 fps, mais indépendant du framerate
const CLICK_TOLERANCE_PX = 5; // au-delà, un pointerdown→pointerup est un drag, pas un clic
// 1.5 au lieu de 2 : l'image passe par plusieurs passes plein écran, et le grain /
// les trames VHS masquent la différence de définition (≈ -44 % de pixels à traiter)
const MAX_PIXEL_RATIO = 1.5;

const pixelRatio = () => Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);

/** Damping frame-rate-indépendant d'un Vector3 vers `target`. */
function dampVec3(vec, target, lambda, dt) {
  vec.x = damp(vec.x, target.x, lambda, dt);
  vec.y = damp(vec.y, target.y, lambda, dt);
  vec.z = damp(vec.z, target.z, lambda, dt);
}

export class SprayShelfScene {
  /** @param {HTMLElement} mount conteneur plein écran du canvas */
  constructor(mount) {
    this.el = mount;
    this.focusParams = { ...FOCUS_DEFAULTS };
    this.clock = new THREE.Clock();
    this.totalTime = 0; // horloge maison pour les animations par phase (chute du piston)
    this.transitionEnergy = 0; // 1 au clic, décroît : pilote le flou de transition

    this.hoverGroup = null; // bombe survolée
    this.focused = null; // bombe sortie du rayon
    this.returning = new Set(); // bombes en train de rentrer au rayon (plusieurs si on enchaîne les projets)
    this.cameraAway = false; // caméra hors de sa pose de repos (gros plan ou retour en cours)
    this.selected = null; // userData de la bombe affichée dans le panneau
    this.canDragging = false;
    this.downPos = null;
    this.lastDrag = [0, 0];
    this.topFallStart = null;

    this.paused = false; // rendu suspendu (page projet par-dessus la scène)
    this.running = false; // boucle d'animation lancée (fin de init)

    this.introActive = true;
    this.introElapsed = 0;
    this.introHold = BOOT_DEFAULTS.introDelay; // secondes d'attente avant que la caméra bouge

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.cans = getCatalog(); // CANS + une bombe auto pour chaque projet sans bombe
  }

  async init() {
    const el = this.el;
    if (!el) throw new Error("Conteneur #mount introuvable");

    // ---- scène, caméra, rendu ----
    const scene = (this.scene = new THREE.Scene());
    setPageBackground(setupBackground(scene, BG_DEFAULTS));

    // FOV large : lentille de caméra de surveillance plutôt que cadrage produit serré
    const camera = (this.camera = new THREE.PerspectiveCamera(
      CAM_DEFAULTS.fov,
      el.clientWidth / Math.max(1, el.clientHeight),
      0.1,
      100
    ));

    // pas d'antialias : l'EffectComposer rend dans ses propres buffers, l'antialias du
    // canvas ne servait qu'à la dernière passe (un simple quad plein écran)
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: false }));
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(el.clientWidth, el.clientHeight);
    el.appendChild(renderer.domElement);

    this.lights = setupLights(scene, renderer, LIGHT_DEFAULTS);
    // Intensités de départ = BOOT_DEFAULTS (intro) : redescendent vers FX_DEFAULTS
    this.fx = new VhsPostFx(renderer, scene, camera, BOOT_DEFAULTS);
    this.fx.setGrade(GRADE_DEFAULTS);

    // ---- chargement en parallèle : modèles + étiquettes utilisées ----
    const loader = new GLTFLoader();
    const [rackGltf, sprayGltf, labelTex, decorGltf] = await Promise.all([
      loader.loadAsync(MODELS.rack),
      loader.loadAsync(MODELS.spray),
      this.loadLabelTextures(),
      // décor facultatif : s'il ne charge pas, la scène s'affiche sans lui plutôt que pas du tout
      DECOR.enabled && DECOR.model
        ? loader.loadAsync(DECOR.model).catch((e) => {
            console.warn("Décor non chargé, scène affichée sans :", e);
            return null;
          })
        : null,
    ]);

    // boîtes des objets du décor posés dans l'armoire : le rayon laisse leur place libre
    const blockers = [];
    if (decorGltf) {
      decorGltf.scene.updateMatrixWorld(true);
      decorGltf.scene.traverse((o) => {
        if (o.isMesh && o.name.startsWith("Objet_")) blockers.push(new THREE.Box3().setFromObject(o));
      });
    }

    // ---- armoire ----
    const rack = rackGltf.scene;
    const box = normalizeRack(rack);
    scene.add(rack);
    this.rackBox = box;
    this.frameCamera(box);

    const rackMeshes = [];
    rack.traverse((o) => {
      if (o.isMesh) rackMeshes.push(o);
    });
    // détection AVANT l'ajout des contours (sinon les rayons les toucheraient)
    const { rows, clearance } = detectShelfRows(rackMeshes, box);

    const mat = MATERIAL_DEFAULTS;
    const outlineMat = createOutlineMaterial(mat);
    rackMeshes.forEach((m) => {
      if (mat.outlineRack) addOutline(m, outlineMat, mat.outlineScaleRack);
      m.userData.stdMaterial = m.material;
    });
    // L'étiquette de l'armoire embarque sa propre texture dans le glTF :
    // on l'exclut du gris toon forcé.
    const etiquette = rack.getObjectByName("Etiquette");
    if (etiquette && etiquette.isMesh) etiquette.userData.hasOwnTexture = true;

    // ---- bombes ----
    const canH = Math.min(1.7, Math.max(0.45, clearance * 0.88));
    const { proto, canD } = createSprayPrototype(sprayGltf.scene, canH);
    const shelf = populateShelf({
      scene,
      box,
      rackMeshes,
      rows,
      canH,
      canD,
      proto,
      cans: this.cans,
      labels: TEX,
      labelTex,
      mat,
      outlineMat,
      blockers,
    });
    this.canGroups = shelf.canGroups;
    this.pickables = shelf.pickables;
    this.pickableGroups = [...new Set(shelf.pickables.map((m) => m.userData.canGroup))];

    // ---- matériaux (toon ou standard, voir MATERIAL_DEFAULTS) ----
    const toon = mat.style === TOON_STYLE;
    const gradientMap = createToonGradient();

    // ---- décor (decor.glb) ----
    if (DECOR.enabled) {
      this.decor = buildDecor({
        scene,
        box,
        gradientMap,
        cfg: DECOR,
        gltf: decorGltf,
        maxAnisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
      });
    }
    rackMeshes.forEach((o) => {
      setPbr(o.userData.stdMaterial, mat.rackRoughness, mat.rackMetalness);
      applyStyle(o, { toon, gradientMap, colorOverride: o.userData.hasOwnTexture ? undefined : RACK_TOON_COLOR });
    });
    shelf.canMeshes.forEach((o) => {
      const std = o.userData.stdMaterial;
      if (o.userData.isCap) {
        setPbr(std, mat.capRoughness, mat.capMetalness);
        std.opacity = mat.capOpacity;
        std.transparent = mat.capTransparent;
      } else {
        setPbr(std, mat.canRoughness, mat.canMetalness);
      }
      applyStyle(o, { toon, gradientMap });
    });

    // ---- groupes de matériaux pour les réglages de luminosité (BRIGHTNESS) ----
    // (un matériau peut porter son propre groupe dans userData.lightGroup, ex. sol / murs)
    const groups = {};
    const addTo = (key, material) =>
      (Array.isArray(material) ? material : [material]).forEach((m) => {
        if (!m || !m.color) return;
        const k = m.userData.lightGroup || key;
        (groups[k] ||= new Set()).add(m);
      });
    rackMeshes.forEach((o) => addTo(o.userData.hasOwnTexture ? "rackLabel" : "rack", o.material));
    shelf.canMeshes.forEach((o) => addTo(o.userData.isCap ? "caps" : "labels", o.material));
    if (this.decor) {
      this.decor.root.traverse((o) => {
        // contours et ombres (MeshBasicMaterial) exclus
        if (o === this.decor.screenMesh) return; // écran : groupe "ecran", ajouté avec l'écran plus bas
        if (o.isMesh && !(Array.isArray(o.material) ? o.material[0] : o.material).isMeshBasicMaterial) {
          addTo(o.userData.lightGroup || "objets", o.material);
        }
      });
    }
    this.lightGroups = groups;

    // ---- télé : prévisualisation des projets ----
    if (SCREEN.enabled) {
      this.screen = createPreviewScreen({
        scene,
        box,
        lookAt: this.camRestPos,
        cfg: SCREEN,
        mesh: this.decor && this.decor.screenMesh, // écran de la télé si présent, sinon plan provisoire
      });
    }
    if (this.screen && this.screen.materials) this.screen.materials.forEach((m) => addTo("ecran", m));
    for (const [key, value] of Object.entries(BRIGHTNESS)) this.setBrightness(key, value);

    this.setupControls();
    this.bindEvents();

    this.ro = new ResizeObserver(() => this.onResize());
    this.ro.observe(el);

    // Les tampons ne servent qu'au premier clic : chargés en arrière-plan pour
    // ne pas retarder l'affichage de la scène.
    buildStampMasks(STAMP_TEXTURES).catch((e) => console.warn("Tampons spray non chargés :", e));

    // Préparation GPU derrière l'écran de chargement : compilation des shaders
    // et envoi des textures (premier rendu). Sans ça, ce travail tombait sur les
    // premières images de l'intro et la faisait saccader.
    if (renderer.extensions.has("KHR_parallel_shader_compile")) await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
    this.fx.render(0);

    // Durée minimale de l'écran de chargement (voir BOOT_DEFAULTS.minLoadingMs).
    const remaining = BOOT_DEFAULTS.minLoadingMs - performance.now();
    if (remaining > 0) await new Promise((r) => setTimeout(r, remaining));

    setLoading(false);
    this.running = true;
    // page projet ouverte pendant le chargement : la boucle démarre à sa fermeture
    if (!this.paused) this.startLoop();
  }

  startLoop() {
    this.clock.getDelta(); // ignore le temps écoulé hors boucle (chargement, pause)
    this.renderer.setAnimationLoop(() => this.tick());
  }

  /**
   * Suspend / reprend le rendu. Utilisé quand une page projet couvre la scène :
   * la scène reste en mémoire (pas de rechargement au retour) mais ne coûte plus rien.
   */
  setPaused(paused) {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!this.running) return; // init pas terminé : il lira this.paused
    if (paused) {
      this.renderer.setAnimationLoop(null);
      if (this.screen) this.screen.idle(); // coupe la vidéo de la télé (relancée au prochain survol)
    } else {
      this.startLoop();
    }
  }

  async loadLabelTextures() {
    const texLoader = new THREE.TextureLoader();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const keys = [...new Set(this.cans.map((c) => c.tex))]; // seulement les étiquettes utilisées
    const entries = await Promise.all(
      keys.map(async (k) => {
        if (!TEX[k]) throw new Error(`Texture "${k}" absente de TEX (config.js)`);
        let t;
        try {
          t = await texLoader.loadAsync(TEX[k]);
        } catch (e) {
          // une étiquette manquante ne doit pas bloquer toute la scène : bombe grise à la place
          console.warn(`Étiquette "${k}" non chargée (${TEX[k]}) :`, e);
          t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
          t.needsUpdate = true;
        }
        t.flipY = false; // UV glTF
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = Math.min(8, maxAniso);
        return [k, t];
      })
    );
    return Object.fromEntries(entries);
  }

  /** Pose de repos (caméra de surveillance en hauteur) et pose d'ouverture (plongée). */
  frameCamera(box) {
    this.computeFraming(box);
    this.camera.position.copy(this.camBootPos);
  }

  /** Distance de cadrage selon le format de la fenêtre (recalculée au redimensionnement). */
  computeFraming(box) {
    const camera = this.camera;
    const rackW = box.max.x - box.min.x;
    const rackH = box.max.y - box.min.y;
    const vFov = (CAM_DEFAULTS.fov * Math.PI) / 180; // pas camera.fov : il change pendant un gros plan
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
    const fitD = Math.max(rackH / (2 * Math.tan(vFov / 2)), rackW / (2 * Math.tan(hFov / 2))) * 1.12;
    this.fitD = fitD;
    this.rackW = rackW;
    this.rackH = rackH;
    // .set sur les vecteurs existants : les animations en cours visent la nouvelle pose
    (this.camRestPos ||= new THREE.Vector3()).set(
      rackW * CAM_DEFAULTS.offsetX,
      rackH * CAM_DEFAULTS.offsetY,
      box.max.z + fitD * CAM_DEFAULTS.distMult
    );
    (this.camBootPos ||= new THREE.Vector3()).set(
      rackW * BOOT_DEFAULTS.camOffsetX,
      rackH * BOOT_DEFAULTS.camOffsetY,
      box.max.z + fitD * BOOT_DEFAULTS.camDistMult
    );
  }

  /**
   * Après un changement de format (rotation du téléphone, fenêtre redimensionnée) :
   * recalcule le cadrage pour que l'armoire reste entière à l'écran. Si l'utilisateur
   * a tourné autour, on garde son angle et on avance / recule seulement la caméra.
   */
  reframe() {
    const oldFit = this.fitD;
    this.computeFraming(this.rackBox);
    if (!this.controls || !oldFit) return; // avant setupControls : rien d'autre à mettre à jour
    if (!this.cameraAway) this.controls.maxDistance = this.fitD * 2.2; // (levée pendant un gros plan)
    const k = this.fitD / oldFit;
    if (Math.abs(k - 1) < 1e-3) return;
    const scaleFrom = (pos, center) => pos.sub(center).multiplyScalar(k).add(center);
    if (this.cameraAway) {
      // gros plan en cours : seule la pose de retour change
      if (this.camHomePos && this.homeLook) scaleFrom(this.camHomePos, this.homeLook);
    } else if (!this.introActive) {
      scaleFrom(this.camera.position, this.controls.target);
    }
    // pendant l'intro, l'animation vise déjà la nouvelle camRestPos
  }

  setupControls() {
    const controls = new OrbitControls(this.camera, this.renderer.domElement);
    // cible basse et décalée : accentue la plongée façon caméra de surveillance
    this.controlsRestTarget = new THREE.Vector3(this.rackW * CAM_DEFAULTS.targetX, this.rackH * CAM_DEFAULTS.targetY, CAM_DEFAULTS.targetZ || 0);
    controls.target.set(
      this.rackW * BOOT_DEFAULTS.targetX,
      this.rackH * BOOT_DEFAULTS.targetY,
      BOOT_DEFAULTS.targetZ || 0
    );
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = ORBIT_MIN_DISTANCE;
    controls.maxDistance = (this.fitD || 12) * 2.2;
    controls.maxPolarAngle = 1.75;
    if (DECOR.enabled) {
      controls.minAzimuthAngle = DECOR.minAzimuth;
      controls.maxAzimuthAngle = DECOR.maxAzimuth;
    }
    controls.autoRotate = AUTO_ROTATE;
    controls.autoRotateSpeed = 0.6;
    controls.enabled = false; // réactivé à la fin de l'intro
    controls.update();
    this.controls = controls;
  }

  /** Multiplie la couleur de base des matériaux d'un groupe (1 = rendu de base). */
  setBrightness(group, value) {
    const set = this.lightGroups && this.lightGroups[group];
    if (!set) return;
    for (const m of set) {
      if (!m.userData.baseColor) m.userData.baseColor = m.color.clone();
      m.color.copy(m.userData.baseColor).multiplyScalar(value);
    }
  }

  /** Réglage d'éclairage en direct (clés de LIGHT_DEFAULTS), utilisé par le panneau ?debug. */
  setLight(key, value) {
    const L = this.lights;
    if (!L) return;
    const light = { ambient: L.ambient, sun: L.sun, fill: L.fill }[key.replace(/(Intensity|Color|X|Y|Z)$/, "")];
    if (key === "exposure") {
      if (this.renderer.toneMapping === THREE.NoToneMapping) this.renderer.toneMapping = THREE.LinearToneMapping;
      this.renderer.toneMappingExposure = value;
    } else if (!light) {
      return;
    } else if (key.endsWith("Intensity")) {
      light.intensity = value;
    } else if (key.endsWith("Color")) {
      light.color.set(value);
    } else {
      light.position[key.slice(-1).toLowerCase()] = value;
    }
  }

  /** Étalonnage final en direct (clés de GRADE_DEFAULTS), utilisé par le panneau ?debug. */
  setGrade(key, value) {
    this.fx.setGrade({ [key]: value });
  }

  /** Change le fond (mêmes clés que BG_DEFAULTS), utilisé par le panneau ?debug. */
  setBackground(bg) {
    if (this.scene.background && this.scene.background.isTexture) this.scene.background.dispose();
    setPageBackground(setupBackground(this.scene, bg));
  }

  /**
   * Pose caméra actuelle exprimée comme CAM_DEFAULTS (à coller dans config.js).
   * Utilisé par le raccourci de débogage "C" (index.html?debug, voir main.js).
   */
  cameraSnapshot() {
    const p = this.camera.position;
    const t = this.controls.target;
    const r = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;
    return {
      offsetX: r(p.x / this.rackW),
      offsetY: r(p.y / this.rackH),
      distMult: r((p.z - this.rackBox.max.z) / this.fitD),
      targetX: r(t.x / this.rackW),
      targetY: r(t.y / this.rackH),
      targetZ: r(t.z),
    };
  }

  // ------------------------------------------------------------------ events

  bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener("pointermove", (e) => this.onPointerMove(e));
    dom.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    dom.addEventListener("pointerup", (e) => this.onPointerUp(e));
    dom.addEventListener("pointercancel", (e) => this.endDrag(e));
    // contexte WebGL perdu (GPU réinitialisé, onglet mis en veille sur mobile) : on arrête
    // la boucle et on prévient ; s'il revient, un rechargement reconstruit proprement la scène
    dom.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.renderer.setAnimationLoop(null);
      setError("Affichage 3D interrompu par le navigateur — rechargement…");
    });
    dom.addEventListener("webglcontextrestored", () => location.reload());
    dom.addEventListener("pointerleave", () => {
      this.pendingHover = null;
      if (!this.canDragging && !this.selected) this.setHoverGroup(null);
    });
  }

  setCursor(cursor) {
    // toujours sur le canvas (un style inline sur le canvas masquerait celui du conteneur)
    this.renderer.domElement.style.cursor = cursor;
  }

  setHoverGroup(g) {
    if (g === this.hoverGroup) return;
    this.hoverGroup = g;
    if (this.screen && !this.focused) {
      if (g) this.screen.play(PROJECTS[g.userData.spec.project]);
      else this.screen.idle();
    }
    this.setCursor(g ? "pointer" : "grab");
    setHover(g ? g.userData : null);
  }

  pick(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    return hits.length ? hits[0].object.userData.canGroup : null;
  }

  onPointerMove(e) {
    if (this.focused && this.canDragging) {
      // tourne/incline autour du pivot centré sur le corps de la bombe
      const pivot = this.focused.userData.pivot;
      pivot.rotation.y += (e.clientX - this.lastDrag[0]) * 0.012;
      pivot.rotation.x = THREE.MathUtils.clamp(pivot.rotation.x + (e.clientY - this.lastDrag[1]) * 0.006, -0.5, 0.5);
      this.lastDrag = [e.clientX, e.clientY];
      return;
    }
    if (this.selected || this.introActive) return;
    // le survol est résolu une fois par image dans tick() (le pointeur peut
    // envoyer bien plus d'événements par seconde que d'images affichées)
    this.pendingHover = { clientX: e.clientX, clientY: e.clientY };
  }

  onPointerDown(e) {
    // second doigt (pincement) : annule le clic en cours ; clic droit / milieu : ignorés
    if (!e.isPrimary) {
      this.downPos = null;
      return;
    }
    if (e.button !== 0) return;
    this.downPos = [e.clientX, e.clientY];
    if (this.focused) {
      e.preventDefault(); // pas de sélection de texte du panneau pendant le drag
      this.canDragging = true;
      this.lastDrag = [e.clientX, e.clientY];
      // capture : le drag continue (et se termine proprement) même si le
      // pointeur sort du canvas ou passe au-dessus du panneau
      try {
        this.renderer.domElement.setPointerCapture(e.pointerId);
      } catch {}
      this.setCursor("grabbing");
    }
  }

  onPointerUp(e) {
    this.endDrag(e);
    if (!this.downPos || !e.isPrimary || e.button !== 0) return;
    const dx = e.clientX - this.downPos[0];
    const dy = e.clientY - this.downPos[1];
    this.downPos = null;
    if (dx * dx + dy * dy < CLICK_TOLERANCE_PX * CLICK_TOLERANCE_PX) this.onClick(e);
  }

  endDrag(e) {
    if (e && e.type === "pointercancel") this.downPos = null;
    if (!this.canDragging) return;
    this.canDragging = false;
    try {
      this.renderer.domElement.releasePointerCapture(e.pointerId);
    } catch {}
    this.setCursor("grab");
  }

  onClick(e) {
    if (this.introActive) return;
    const g = this.pick(e);
    if (this.focused) {
      // clic à côté de la bombe exposée : on la range
      if (g !== this.focused) this.unfocus();
      return;
    }
    if (g) this.focusCan(g);
  }

  // ------------------------------------------------------------ focus / navigation

  /** Sort une bombe du rayon et affiche son projet (depuis le rayon ou depuis une autre bombe). */
  focusCan(g) {
    if (this.introActive || !g || this.focused === g) return;

    if (this.focused) {
      // passage direct d'un projet à l'autre : l'ancienne bombe rentre au rayon
      // pendant que la nouvelle sort, la caméra reste en gros plan
      this.sendBack(this.focused);
    } else if (!this.cameraAway) {
      // pose de retour, capturée seulement quand la caméra est vraiment au repos
      this.camHomePos = this.camera.position.clone();
      this.homeLook = this.controls.target.clone();
    }
    if (this.returning.delete(g) && g.userData.topPiece) {
      // re-sélectionnée pendant son retour : elle repart vers l'avant, piston remis
      g.userData.topPiece.position.copy(g.userData.topHomePos);
    }

    this.focused = g;
    this.cameraAway = true;
    this.canDragging = false;
    this.controls.enabled = false;
    this.controls.minDistance = 0;
    this.controls.maxDistance = Infinity;
    this.transitionEnergy = 1;
    this.computeFocusPose();
    this.topFallStart = this.totalTime; // relance la séquence éjection + chute du piston
    this.selected = g.userData;
    this.setHoverGroup(null);
    if (this.screen) this.screen.play(PROJECTS[g.userData.spec.project]);
    setSelected(this.selected);
    setProjectNav(this.adjacentProjects());
    this.setCursor("grab");
  }

  /**
   * Poses du gros plan (bombe, caméra, point visé) d'après FOCUS_DEFAULTS, ou
   * FOCUS_PORTRAIT sur un écran en hauteur. X en fraction de la largeur de l'armoire.
   */
  computeFocusPose() {
    const fp = this.camera.aspect < 1 ? { ...this.focusParams, ...FOCUS_PORTRAIT } : this.focusParams;
    const box = this.rackBox;
    const rackW = box.max.x - box.min.x;
    const canZ = box.max.z + fp.focusZOffset;
    (this.focusPos ||= new THREE.Vector3()).set(rackW * fp.focusXFrac, fp.focusY, canZ);
    (this.focusLook ||= new THREE.Vector3()).set(rackW * fp.lookXFrac, fp.lookY, canZ + fp.lookZOffset);
    (this.camFocusPos ||= new THREE.Vector3()).set(rackW * fp.camXFrac, fp.camY, canZ + fp.camZOffset);
    this.focusFov = fp.fov;
    this.focusFisheye = fp.fisheye;
  }

  /** Rapproche le champ de vision de la caméra de `target` (degrés). */
  dampFov(target, lambda, dt) {
    const cam = this.camera;
    if (Math.abs(cam.fov - target) < 1e-3) return;
    cam.fov += (target - cam.fov) * (1 - Math.exp(-lambda * dt));
    cam.updateProjectionMatrix();
  }

  /** Réglage en direct (panneau ?debug) : recalcule le gros plan de la bombe sortie. */
  refocus() {
    if (this.focused) this.computeFocusPose();
  }

  /** Range la bombe exposée et ferme le panneau. */
  unfocus() {
    if (!this.focused) return;
    this.sendBack(this.focused);
    this.focused = null;
    this.canDragging = false;
    this.selected = null;
    this.transitionEnergy = 1;
    setSelected(null);
    if (this.screen) this.screen.idle();
  }

  sendBack(g) {
    // le spin d'exposition tourne sans fin : on le ramène à moins d'un tour,
    // sinon le retour "rembobine" visiblement plusieurs tours
    const pivot = g.userData.pivot;
    if (pivot) pivot.rotation.y %= Math.PI * 2;
    this.returning.add(g);
  }

  /** Remet une bombe exactement à sa place de rayon. */
  resetCan(g) {
    const u = g.userData;
    g.position.copy(u.homePos);
    if (u.pivot) u.pivot.rotation.set(0, 0, 0);
    if (u.topPiece) u.topPiece.position.copy(u.topHomePos);
  }

  /** Projets présents sur le rayon, dans l'ordre de projects.js. */
  shelfProjects() {
    const onShelf = new Set(this.pickableGroups.map((g) => g.userData.spec.project));
    return Object.keys(PROJECTS).filter((k) => onShelf.has(k));
  }

  adjacentProjects() {
    const list = this.shelfProjects();
    const i = this.focused ? list.indexOf(this.focused.userData.spec.project) : -1;
    if (i < 0 || list.length < 2) return { prev: null, next: null };
    const at = (d) => PROJECTS[list[(i + d + list.length) % list.length]];
    return { prev: at(-1), next: at(1) };
  }

  /** Flèches du panneau / clavier : dir = -1 (précédent) ou +1 (suivant). */
  showAdjacentProject(dir) {
    if (!this.focused) return;
    const list = this.shelfProjects();
    const i = list.indexOf(this.focused.userData.spec.project);
    if (i < 0 || list.length < 2) return;
    this.focusCan(this.canForProject(list[(i + dir + list.length) % list.length]));
  }

  /** Bombe la plus en façade (puis la plus centrale) qui porte ce projet. */
  canForProject(key) {
    let best = null;
    let bestScore = -Infinity;
    for (const g of this.pickableGroups) {
      if (g === this.focused || g.userData.spec.project !== key) continue;
      const home = g.userData.homePos;
      const score = home.z * 10 - Math.abs(home.x);
      if (score > bestScore) {
        bestScore = score;
        best = g;
      }
    }
    return best;
  }

  // ------------------------------------------------------------------ boucle

  tick() {
    // borne le delta : évite un saut de mouvement/flou au retour d'un onglet en arrière-plan
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.totalTime += dt;

    if (this.pendingHover) {
      if (!this.selected && !this.introActive) this.setHoverGroup(this.pick(this.pendingHover));
      this.pendingHover = null;
    }
    this.updateHover(dt);
    if (this.screen) this.screen.update(dt);
    if (this.introActive) {
      this.updateIntro(dt);
    } else {
      if (this.focused) this.updateFocus(dt);
      this.updateReturning(dt);
      if (!this.focused && this.cameraAway) this.updateCameraReturn(dt);
    }
    this.controls.update();

    if (!this.introActive) this.updateVhsWobble();

    // flou de transition : pic au clic (focusCan/unfocus), puis s'estompe
    const fp = this.focusParams;
    this.transitionEnergy = damp(this.transitionEnergy, 0, fp.blurDecay, dt);
    this.fx.setBlur(this.transitionEnergy * fp.blurMax);

    this.fx.render(performance.now() * 0.001);
  }

  updateHover(dt) {
    for (const g of this.canGroups) {
      const target = g.userData.baseScale * (g === this.hoverGroup ? HOVER_SCALE : 1);
      if (g.scale.x !== target) g.scale.setScalar(damp(g.scale.x, target, HOVER_LAMBDA, dt));
    }
  }

  /**
   * Intro "connexion à une caméra de surveillance" : la caméra passe de la
   * plongée à sa pose de repos pendant que l'effet VHS redescend.
   */
  updateIntro(dt) {
    if (this.introHold > 0) {
      this.introHold -= dt; // pose d'ouverture figée pendant le début du fondu
      return;
    }
    const camera = this.camera;
    const controls = this.controls;
    this.introElapsed += dt;
    dampVec3(camera.position, this.camRestPos, BOOT_DEFAULTS.posLambda, dt);
    dampVec3(controls.target, this.controlsRestTarget, BOOT_DEFAULTS.posLambda, dt);
    this.fx.dampTo(FX_DEFAULTS, BOOT_DEFAULTS.fxLambda, dt);
    // Ne termine que si on est quasi arrivé (sinon le snap final est visible) ;
    // le délai n'est qu'un filet de sécurité.
    const settled =
      camera.position.distanceTo(this.camRestPos) < 0.02 && controls.target.distanceTo(this.controlsRestTarget) < 0.02;
    if (settled || this.introElapsed > BOOT_DEFAULTS.transitionDuration * 2) {
      camera.position.copy(this.camRestPos);
      controls.target.copy(this.controlsRestTarget);
      this.fx.set(FX_DEFAULTS);
      this.introActive = false;
      controls.enabled = true;
    }
  }

  /** La bombe sort de l'armoire, la caméra se rapproche, le piston est éjecté puis tombe. */
  updateFocus(dt) {
    const fp = this.focusParams;
    const f = this.focused;
    dampVec3(f.position, this.focusPos, fp.posLambda, dt);
    if (!this.canDragging) f.userData.pivot.rotation.y += fp.spinSpeed * dt; // rotation d'exposition
    dampVec3(this.camera.position, this.camFocusPos, fp.camLambda, dt);
    dampVec3(this.controls.target, this.focusLook, fp.lookLambda, dt);
    this.dampFov(this.focusFov, fp.camLambda, dt);
    this.fx.fisheye = THREE.MathUtils.damp(this.fx.fisheye, this.focusFisheye, fp.camLambda, dt);

    const { topPiece, topHomePos: home, fallSign: sign } = f.userData;
    if (!topPiece || this.topFallStart == null) return;
    const t = this.totalTime - this.topFallStart;
    if (t < fp.topPopDuration) {
      // éjection : montée + décalage latéral, easeOutCubic
      const k = 1 - Math.pow(1 - t / fp.topPopDuration, 3);
      topPiece.position.set(home.x + fp.topPopShiftX * sign * k, home.y + fp.topLift * k, home.z);
    } else {
      // chute : accélère façon gravité (easeIn) jusqu'à sortir de l'écran
      const ft = Math.min(1, (t - fp.topPopDuration) / fp.topFallDuration);
      topPiece.position.set(
        home.x + fp.topPopShiftX * sign,
        home.y + fp.topLift - (fp.topLift + fp.topFallDistance) * ft * ft,
        home.z
      );
    }
  }

  /** Bombes qui rentrent au rayon (le piston reste tombé et n'est replacé qu'à l'arrivée). */
  updateReturning(dt) {
    const fp = this.focusParams;
    for (const g of this.returning) {
      const pivot = g.userData.pivot;
      dampVec3(g.position, g.userData.homePos, fp.posLambda, dt);
      pivot.rotation.x = damp(pivot.rotation.x, 0, fp.tiltLambda, dt);
      pivot.rotation.y = damp(pivot.rotation.y, 0, fp.tiltLambda, dt);
      if (g.position.distanceTo(g.userData.homePos) < 0.01) {
        this.resetCan(g);
        this.returning.delete(g);
      }
    }
  }

  /** Retour de la caméra à sa pose d'avant le gros plan, puis rend la main aux contrôles. */
  updateCameraReturn(dt) {
    const fp = this.focusParams;
    const camera = this.camera;
    const controls = this.controls;
    dampVec3(camera.position, this.camHomePos, fp.camLambda, dt);
    dampVec3(controls.target, this.homeLook, fp.lookLambda, dt);
    this.dampFov(CAM_DEFAULTS.fov, fp.camLambda, dt);
    this.fx.fisheye = THREE.MathUtils.damp(this.fx.fisheye, 0, fp.camLambda, dt);
    if (camera.position.distanceTo(this.camHomePos) < 0.02 && controls.target.distanceTo(this.homeLook) < 0.02) {
      camera.position.copy(this.camHomePos);
      controls.target.copy(this.homeLook);
      this.dampFov(CAM_DEFAULTS.fov, Infinity, 1);
      this.fx.fisheye = 0;
      this.cameraAway = false;
      controls.minDistance = ORBIT_MIN_DISTANCE;
      controls.maxDistance = this.fitD * 2.2;
      controls.enabled = true;
    }
  }

  /**
   * Instabilité de bande : somme de 3 sinusoïdes normalisée en [0,1], puis
   * remappée entre le min et le max propres à chaque effet.
   */
  updateVhsWobble() {
    const o = OSCILLATION_DEFAULTS;
    const t = this.totalTime;
    const maxWobble = o.weight1 + o.weight2 + o.weight3;
    let w = 0.5;
    if (o.enabled && maxWobble > 0) {
      const wobble =
        Math.sin(t * o.freq1 + o.phase1) * o.weight1 +
        Math.sin(t * o.freq2 + o.phase2) * o.weight2 +
        Math.sin(t * o.freq3 + o.phase3) * o.weight3;
      w = (wobble / maxWobble + 1) / 2;
    }
    this.fx.set({
      aberration: lerp(o.aberrationMin, o.aberrationMax, w),
      grain: lerp(o.grainMin, o.grainMax, w),
      scanlineOpacity: lerp(o.scanlineMin, o.scanlineMax, w),
    });
  }

  onResize() {
    const w = this.el.clientWidth;
    const h = this.el.clientHeight;
    if (!w || !h) return;
    const pr = pixelRatio();
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.rackBox) this.reframe();
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.fx.setSize(w, h, pr);
  }
}
