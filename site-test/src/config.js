// Réglages de la scène "Boutique Spray 3D" : catalogue des bombes, chemins des
// assets, et tous les réglages visuels/animations figés après tuning à l'oeil.
// Le contenu des projets est dans projects.js. Les assets web sont générés par
// tools/optimize_assets.py à partir de sources/ (ne pas les éditer à la main).

export const AUTO_ROTATE = false;
export const SHOW_HINT = true;

// Affichage d'un projet au clic sur une bombe :
//   "page"  → la bombe sort du rayon avec une légende, puis page dédiée (#/projet/<id>)
//   "panel" → ancien panneau par-dessus la scène (#info-modal)
export const PROJECT_VIEW = "page";

// Adresse de contact (lien EMAIL du pied de page), en deux morceaux pour
// qu'elle n'apparaisse jamais en clair dans le HTML : les robots qui
// aspirent les adresses lisent le HTML sans exécuter le JS.
export const CONTACT_EMAIL = { user: "victor.liger28", domain: "gmail.com" };

export const MODELS = {
  rack: "assets/models/armoire.glb",
  spray: "assets/models/spray.glb",
};

// Étiquettes des bombes (UV du modèle Blender). Seules celles utilisées par
// CANS sont téléchargées.
export const TEX = {
  hdRed: "assets/textures/labels/home-deco-red.webp",
  hdBlue: "assets/textures/labels/home-deco-blue.webp",
  hdGreen: "assets/textures/labels/home-deco-green.webp",
  yellow: "assets/textures/labels/yellow.webp",
  pink: "assets/textures/labels/pink.webp",
  bordeau: "assets/textures/labels/bordeaux.webp",
  gris: "assets/textures/labels/gris.webp",
  gold: "assets/textures/labels/gold.webp",
  rack: "assets/textures/labels/racktona.webp",
  chrome: "assets/textures/labels/spectral-chrome.webp",
  white: "assets/textures/labels/racktona-white.webp",
};

// Textures noir & blanc "tampon" jouées en surimpression quand on sélectionne
// une bombe (voir playSprayStamp dans ui.js) — polarité mixte à la source (encre
// sombre sur fond clair, ou l'inverse selon l'image), normalisée au chargement.
// Chargées en arrière-plan, après l'affichage de la scène.
export const STAMP_TEXTURES = [1, 2, 3, 4, 5, 6, 7].map((n) => `assets/textures/stamps/${n}.webp`);

export const CANS = [
  { tex: "hdRed", cap: "#e31f40", brand: "HOME DECO", color: "Primary Red", shelf: 2, x: -2.25, project: "streetFood" },
  { tex: "hdBlue", cap: "#1f58de", brand: "HOME DECO", color: "Primary Blue", shelf: 2, x: -1.5, project: "stageNovomax" },
  { tex: "hdGreen", cap: "#2fa73d", brand: "HOME DECO", color: "Primary Green", shelf: 2, x: -0.75, project: "synthe" },
  { tex: "yellow", cap: "#e3d23a", brand: "HOME DECO", color: "Yellow Jaune", shelf: 2, x: 0, project: "horsfer" },
  { tex: "pink", cap: "#c157b8", brand: "HOME DECO", color: "Pink Rose", shelf: 2, x: 0.75, project: "poppyAI" },
  { tex: "bordeau", cap: "#6b1f3f", brand: "HOME DECO", color: "Red Wine", shelf: 2, x: 1.5, project: "instancing3d" },
  { tex: "gris", cap: "#4d5866", brand: "HOME DECO", color: "Grey Gris", shelf: 2, x: 2.25, project: "rotoscopie" },
  { tex: "rack", cap: "#1c1c1e", brand: "RACKTONA", color: "Universal Black MATE", shelf: 1, x: -2.7, project: "vjingStrobokidz" },
  { tex: "rack", cap: "#16161a", brand: "RACKTONA", color: "Universal Black", shelf: 1, x: -2.05, project: "empreintes" },
  { tex: "rack", cap: "#e7e7e4", brand: "RACKTONA", color: "Universal White MATE", shelf: 1, x: -1.4, project: "communsNumeriques" },
  { tex: "rack", cap: "#f2f2f2", brand: "RACKTONA", color: "Universal White", shelf: 1, x: -0.75, project: "touchFeedback" },
  { tex: "chrome", cap: "#b9bfc7", brand: "SPECTRAL", color: "Silver Chrome", shelf: 1, x: 0.45, project: "coverRework" },
  { tex: "chrome", cap: "#b9bfc7", brand: "SPECTRAL", color: "Silver Chrome", shelf: 1, x: 1.1, project: "coverRework" },
  { tex: "gold", cap: "#c9a227", brand: "BLENDTONE", color: "Creative Hobbies — Gold", shelf: 1, x: 2.0, project: "aiExperiments" },
  { tex: "gold", cap: "#c9a227", brand: "BLENDTONE", color: "Creative Hobbies — Gold", shelf: 1, x: 2.65, project: "aiExperiments" },
  { tex: "rack", cap: "#16161a", brand: "RACKTONA", color: "Universal Black", shelf: 0, x: -2.5, project: "empreintes" },
  { tex: "rack", cap: "#c8102e", brand: "RACKTONA", color: "Universal Red", shelf: 0, x: -1.85, project: "vrTagging" },
  { tex: "rack", cap: "#f2f2f2", brand: "RACKTONA", color: "Universal White", shelf: 0, x: -1.2, project: "touchFeedback" },
  { tex: "rack", cap: "#e0359a", brand: "RACKTONA", color: "Universal Magenta", shelf: 0, x: -0.55, project: "digitalWriting" },
];

// Caméra "surveillance" et intensités de l'effet VHS, réglées à l'oeil via un
// panneau de debug (lil-gui, retiré depuis) puis figées ici comme valeurs finales.
// Télé à droite de l'armoire (objet TV_Ecran de decor.glb, voir scene/screen.js) :
// au survol d'une bombe, elle lance la vidéo du projet (champ `preview` du projet
// si défini, sinon sa vidéo principale ou la 1re vidéo de la galerie).
export const SCREEN = {
  enabled: true,
  // width / height / gap / y / z : plan de secours, seulement si decor.glb n'a pas de télé
  width: 2.4,
  height: 1.8, // format 4:3, façon moniteur
  gap: 0.6, // espace entre l'armoire et l'écran
  y: 0.2, // hauteur du centre de l'écran (l'armoire va de -3.2 à 3.2)
  z: 0,
  idleDelay: 1.2, // secondes avant le retour à la neige quand on ne survole plus rien
  // visuels de l'écran (PNG transparents 1600×1215 de sources/textures/tv, convertis en WebP)
  overlays: {
    noSignal: "assets/textures/tv/no-signal.webp", // repos + erreur
    loading: "assets/textures/tv/loading.webp", // chargement de la vidéo
    play: "assets/textures/tv/play.webp", // par-dessus la vidéo
  },
};

// Luminosité par groupe de textures : multiplicateur de la couleur des
// matériaux (1 = rendu de base, 0.8 = 20 % plus sombre, 1.2 = 20 % plus clair).
// Réglable en direct avec index.html?debug (panneau en haut à droite).
export const BRIGHTNESS = {
  sol: 2.8, // sol et carrelage (decor.glb)
  murs: 2.43, // murs (decor.glb)
  rack: 1.51, // armoire
  rackLabel: 0.9, // étiquette / bandeau de prix de l'armoire
  labels: 1.3, // étiquettes et corps des bombes
  caps: 1.3, // bouchons et colliers des bombes
  pots: 2.2, // pots de peinture
  cartons: 2.9, // cartons
  tele: 2.8, // coque de la télé
  ecran: 1.6, // image de l'écran de la télé (neige, vidéo, écrans d'interface)
  objets: 1, // autres objets de decor.glb
};

export const CAM_DEFAULTS = {
  fov: 48,
  offsetX: 1.153, // position caméra = rackW * offsetX
  offsetY: 0.162, // position caméra = rackH * offsetY
  distMult: 0.684, // position caméra (z) = box.max.z + fitD * distMult
  targetX: -0.014, // controls.target = rackW * targetX
  targetY: -0.109, // controls.target = rackH * targetY
  targetZ: 0.328, // controls.target.z (unités de scène)
};
// Décor autour de l'armoire : sol, murs, pots, cartons et télé de decor.glb (voir scene/decor.js).
export const DECOR = {
  enabled: true,
  // sol, murs et objets modélisés dans Blender (à trier/scène_pots.blend → tools/bake_decor.py)
  model: "assets/models/decor.glb",
  modelTint: "#b0b0b0", // assombrit la texture cuite (l'éclairage toon surexpose les tons clairs)
  modelEdges: false, // contours roses sur le décor (désactivés : réservés aux bombes)
  // rotation de la caméra limitée pour ne jamais voir l'envers du mur (radians)
  minAzimuth: -1.1,
  maxAzimuth: 1.1,
};

// Étalonnage final de l'image (réglable avec index.html?debug). Valeurs neutres :
// brightness 0, contrast 1, saturation 1, hue 0, niveaux 0 / 1 / gamma 1 / 0 / 1.
export const GRADE_DEFAULTS = {
  brightness: 0.03, // luminosité (-1 à 1)
  contrast: 1.12, // contraste (1 = inchangé)
  saturation: 1.1, // saturation (0 = noir et blanc)
  hue: -8, // rotation de teinte, en degrés
  inBlack: 0.04, // niveaux : noir d'entrée
  inWhite: 0.86, // niveaux : blanc d'entrée
  gamma: 1.16, // niveaux : gamma des tons moyens (> 1 = plus clair)
  outBlack: 0.06, // niveaux : noir de sortie
  outWhite: 0.98, // niveaux : blanc de sortie
};

// Valeurs de repos visées à la fin de l'intro (ensuite l'oscillation prend le relais).
export const FX_DEFAULTS = {
  aberration: 0.00015,
  grain: 0.36,
  scanlineCount: 310,
  scanlineOpacity: 0.014,
};

// Cadrage du gros plan produit (clic sur une bombe) + vitesses d'animation +
// flou de transition.
export const FOCUS_DEFAULTS = {
  focusY: -0.81, // hauteur de la bombe sortie de l'armoire
  focusZOffset: 1.06, // distance de sortie devant l'armoire
  lookY: -0.29, // hauteur visée par les contrôles orbit
  camY: -0.75, // hauteur caméra en gros plan
  camZOffset: 1.67, // recul caméra par rapport à la bombe sortie
  // Cadrage décalé vers la droite pour garder la télé dans le champ (réglé au panneau
  // index.html?debug=cadrage). X en fraction de la largeur de l'armoire.
  focusXFrac: 0.67, // décalage latéral de la bombe sortie
  camXFrac: 1.34, // décalage latéral de la caméra
  lookXFrac: 0.62, // décalage latéral du point visé
  fov: 47.27, // champ de vision (degrés) pendant le gros plan ; plus petit = effet téléobjectif
  fisheye: 0.06, // déformation en barillet pendant le gros plan (0 = aucune, ~1 = fisheye marqué)
  lookZOffset: -1.85, // profondeur du point visé par rapport à la bombe (négatif = plus loin derrière)
  spinSpeed: 0.7, // rad/s, rotation d'exposition une fois sortie
  posLambda: 3.4, // vitesse d'approche de la bombe (plus bas = plus lent/doux)
  camLambda: 2.7, // vitesse d'approche caméra
  lookLambda: 8.1, // vitesse d'approche de la cible orbit
  tiltLambda: 8.5, // vitesse de retour à plat (inclinaison, rotation d'origine)
  blurMax: 0.4, // flou de transition, rayon en pixels au pic du mouvement (le noyau du shader l'amplifie ~4x)
  blurDecay: 0.5, // vitesse à laquelle le flou de transition s'estompe
  // Le piston ("Top044") ne flotte plus : il est éjecté (montée + décalage
  // latéral) puis tombe au sol façon gravité jusqu'à disparaître de l'écran.
  topLift: 0.4, // montée locale pendant la phase d'éjection
  topPopDuration: 0.74, // durée (s) de la phase montée + décalage (easeOut)
  topPopShiftX: 0.15, // décalage latéral local pendant l'éjection
  topFallDuration: 0.31, // durée (s) de la chute (easeIn, façon gravité)
  topFallDistance: 4, // distance locale de chute sous sa position d'origine
};

// Écran en portrait (téléphone) : trop étroit pour la bombe + la télé, on garde
// l'ancien gros plan centré sur la bombe. Remplace ces clés de FOCUS_DEFAULTS.
export const FOCUS_PORTRAIT = {
  focusY: 0.04,
  focusZOffset: 1,
  lookY: 0,
  camY: 0,
  camZOffset: 3.5,
  focusXFrac: 0,
  camXFrac: 0,
  lookXFrac: 0,
  lookZOffset: 0,
  fov: 48,
  fisheye: 0,
};

// Éclairage, matériaux et fond.
export const LIGHT_DEFAULTS = {
  ambientColor: "#66b8ea",
  ambientIntensity: 0.78,
  sunColor: "#fffffa",
  sunIntensity: 1.8,
  sunX: -1.5,
  sunY: 3.9,
  sunZ: 1.6,
  fillColor: "#2f3237",
  fillIntensity: 0.64,
  fillX: -6,
  fillY: 0.5,
  fillZ: -4,
  toneMapping: "Linear", // None | Linear | Reinhard | Cineon | ACESFilmic
  exposure: 0.8, // exposition générale (Linear 1 = rendu brut, identique à None)
};
export const MATERIAL_DEFAULTS = {
  style: "Toon (cel-shading)", // "Standard" | "Toon (cel-shading)"
  outlineOn: true,
  outlineColor: "#e95ef3",
  outlineRack: false, // contours roses : bombes uniquement (true = aussi sur l'armoire)
  outlineScaleRack: 1.002,
  outlineScaleCan: 1.02,
  rackRoughness: 0.31,
  rackMetalness: 0,
  canRoughness: 0.36,
  canMetalness: 0.09,
  capRoughness: 0.66,
  capMetalness: 0,
  capOpacity: 1,
  capTransparent: false,
};
export const BG_DEFAULTS = {
  mode: "Dégradé", // "Uni" | "Dégradé"
  color: "#b8e4ff",
  color2: "#865f83",
  fogOn: false,
  fogColor: "#242424",
  fogNear: 11.5,
  fogFar: 35,
};

// Intro d'ouverture façon "connexion à une caméra de surveillance" : pose
// caméra en plongée + effet VHS intensifié, avant de basculer vers la
// position/les intensités par défaut (voir SprayShelfScene.updateIntro()).
export const BOOT_DEFAULTS = {
  camOffsetX: 2.082,
  camOffsetY: 1.002,
  camDistMult: 1.18,
  targetX: 0.049,
  targetY: 0.015,
  targetZ: -0.521, // cible z (unités de scène)
  aberration: 0.0025,
  grain: 0.95,
  scanlineCount: 140,
  scanlineOpacity: 0.3,
  // Assez élevé pour que le damping ait quasiment fini de converger avant la
  // coupure (voir SprayShelfScene.updateIntro()) : sinon le "snap" final aux valeurs exactes de
  // repos est perceptible (petit saut), un peu de marge suffit à l'éliminer.
  posLambda: 2.6,
  fxLambda: 2.6,
  transitionDuration: 2.4, // secondes
  // Durée minimale de l'écran "connexion caméra" (depuis l'ouverture de la page) :
  // laisse le temps aux 3 lignes du terminal de s'afficher et d'être lues, même
  // quand les assets arrivent en une fraction de seconde (cache).
  minLoadingMs: 3200,
  // Pause sur la pose d'ouverture après le début du fondu, avant que la caméra
  // ne commence à bouger : l'intro démarre sur une image stable.
  introDelay: 0, // secondes (0 = la caméra part dès que l'écran de chargement s'efface)
};

// Oscillation continue de l'effet VHS une fois hors intro (voir SprayShelfScene.updateVhsWobble()) :
// wobble = 3 sinusoïdes sommées (fréquence/poids/phase indépendants, pour un
// mouvement moins mécanique qu'une seule pulsation régulière), normalisé puis
// remappé en min-max explicite pour chaque effet (plutôt qu'une amplitude
// relative autour de FX_DEFAULTS : donne un contrôle direct sur les bornes).
export const OSCILLATION_DEFAULTS = {
  enabled: true,
  freq1: 2.95,
  weight1: 1.03,
  phase1: 1.85,
  freq2: 5.9,
  weight2: 1.28,
  phase2: 3.78,
  freq3: 12,
  weight3: 0.59,
  phase3: 4.48,
  aberrationMin: 0.0001,
  aberrationMax: 0.0005,
  grainMin: 0.22,
  grainMax: 0.41,
  scanlineMin: 0.014,
  scanlineMax: 0.06,
};
