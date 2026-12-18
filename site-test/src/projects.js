// Contenu éditorial du portfolio : une fiche par projet, associée à un ou
// plusieurs modèles de bombe via le champ `project` des entrées CANS (config.js).
// Contenu migré depuis l'ancien portfolio (crunch-folio) ; les visuels sont
// hébergés sur Dropbox/YouTube (liens "raw=1").
//
// Texte affiché quand une bombe pointe vers un projet inexistant.
export const PROJECT_DESC =
  "Chaque bombe de peinture est une porte d'entrée vers un projet du portfolio. " +
  "Celle-ci n'est pas encore reliée : indique le projet à présenter ici et son contenu remplacera ce texte.";

// Champs par projet :
//   title, desc      → titre / résumé court, utilisés par le panneau compact (teaser)
//   label             → image utilisée dans le panneau compact à la place de
//                       l'étiquette de la bombe (absent = on garde l'étiquette bombe)
//   hero              → media principal du lecteur plein écran : { type: "video"|"image"|"youtube", src|id }
//   body              → paragraphes de texte complet (repris de l'ancienne page projet)
//   gallery           → medias additionnels du lecteur, même forme que hero
//   links             → liens externes annexes (ex: Instagram, site web, Github) : { label, href }
//   comingSoon        → projet réservé mais pas encore documenté (pas de hero/body)
//   year, tags        → (optionnel) année et mots-clés affichés sous le titre de la page projet
//   music             → (optionnel) crédits des musiques utilisées dans les vidéos :
//                       [{ title, artist, href? }] (href = lien vers le morceau, facultatif)
export const PROJECTS = {
  empreintes: {
    title: "Empreintes — Expérimentations Plastiques et Numériques",
    tags: ["Expérimentation plastique", "TouchDesigner", "Python", "Ableton"],
    desc: "Un travail autour de l'empreinte : expérimentations plastiques (pliage, froissage, encre) inspirées de Supports/Surfaces, reliefs générés dans TouchDesigner à partir de ces textures, et sons obtenus par spectrogramme à partir des images.",
    label: "https://www.dropbox.com/scl/fi/wajc54ai7urxf4se7zp2z/empreinte1.jpg?rlkey=nwvhmn6s8qvdllhyxnn7ifimv&st=vx1289ty&raw=1",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/vcfhvw0l0k76dfislm2px/LIGER_Victor-Rendu-Empreintes-light-compress.mp4?rlkey=0tz0rpa8o3vc3y0lg55oe4ogp&st=p8cj3cmv&raw=1" },
    body: [
      "Les références engagées lors de mes recherches et expérimentations se sont concentrées autour du mouvement Supports / Surfaces. Le travail de Jean-Pierre Pincemin ainsi que celui de Simon Hantaï autour du pliage et du froissage du support m'ont inspiré lors de mes expérimentations. Mon choix lors de la sélection des supports s'est tourné vers des papiers possédant déjà des textures, des traces d'usure ou des impressions. Cela m'a permis d'avoir une base intéressante avant même d'y appliquer de l'encre et de la peinture acrylique.",
      "Pour le passage vers le numérique, j'ai voulu représenter en volume les différentes expérimentations, notamment les froissages, qui m'ont inspiré des terrains montagneux. Grâce au logiciel Touch Designer, j'ai pu réaliser des terrains en relief à partir des scans et des photographies de mes expérimentations.",
      "Pour aller plus loin, j'ai souhaité utiliser mes empreintes pour générer des sons avec la méthode du spectrogramme, à la manière dont Aphex Twin peut parfois utiliser des images dans sa musique. Pour cela, j'ai réalisé un programme Python avec l'assistance d'une IA, ce qui m'a permis de convertir mes images en fichiers audio, que j'ai ensuite retravaillés dans le logiciel Ableton.",
    ],
    gallery: [
      { type: "video", src: "https://www.dropbox.com/scl/fi/pamn1ihm8d826jrg2bsyl/LIGER_Victor-Rendu-avec-sons-g-n-r-s-compress.mp4?rlkey=tw0b1unjm4ywxyt9794dkh78u&st=rzarvkp9&raw=1" },
      { type: "image", src: "https://www.dropbox.com/scl/fi/wajc54ai7urxf4se7zp2z/empreinte1.jpg?rlkey=nwvhmn6s8qvdllhyxnn7ifimv&st=vx1289ty&raw=1" },
      { type: "image", src: "https://www.dropbox.com/scl/fi/3mhmjgdj67hv6ok1qina2/empreinte_mix.jpg?rlkey=xjz140u7qz6j461l76i5ds6uj&st=pndv7txy&raw=1" },
    ],
  },
  coverRework: {
    title: "Cover Rework — Pochette Illmatic revisitée",
    tags: ["3D", "Blender", "Pochette"],
    desc: "Une modernisation personnelle de la pochette de l'album Illmatic de Nas, réalisée dans Blender avec les techniques de design 3D actuelles, en hommage à ce classique du hip-hop.",
    label: "https://www.dropbox.com/scl/fi/wkdb57vtylq0f7qpnv800/blender-cover-compress.jpg?rlkey=clgtjk30gp6jcexlmem33533e&raw=1",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/9phf87e5kf7b08wgl7396/Reels.mp4?rlkey=hhr4s0wn22h2gu3byuqhms00t&raw=1" },
    body: [
      "Dans le cadre d'un projet personnel, j'ai décidé de moderniser la pochette de l'album Illmatic de Nas en utilisant les tendances et techniques de design actuelles dans Blender.",
      "En explorant ma créativité et mes compétences en matière de design graphique et 3D, j'ai souhaité rendre hommage à un classique du hip-hop en donnant une nouvelle vie à sa pochette emblématique.",
      "J'ai donc utilisé les outils et les techniques les plus récents pour créer une version actualisée de cette pochette, tout en conservant l'esprit original de l'album.",
    ],
    gallery: [
      { type: "video", src: "https://www.dropbox.com/scl/fi/6n462abazec294fc403gi/Reels-2.mp4?rlkey=0ylo0ll4h8jejuj83hf3ow56f&raw=1" },
      { type: "video", src: "https://www.dropbox.com/scl/fi/kl0wqfl0lggqvjc6p87pe/loop.mp4?rlkey=bx8wlcc7jknrhblaedn3tlwo2&raw=1" },
      { type: "image", src: "https://www.dropbox.com/scl/fi/wkdb57vtylq0f7qpnv800/blender-cover-compress.jpg?rlkey=clgtjk30gp6jcexlmem33533e&raw=1" },
    ],
  },
  touchFeedback: {
    title: "TouchDesigner — Feedback Experiments",
    tags: ["TouchDesigner", "Génératif"],
    desc: "Une série d'expérimentations autour des boucles de feedback dans TouchDesigner, à partir de tutoriels détournés pour obtenir de nouvelles formes et de nouveaux mouvements génératifs.",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/g4yferfepkdaf658accrj/FeedBack-Face-Compress.mp4?rlkey=7iht7bq0di2llxr27dwp7u029&raw=1" },
    body: [
      "J'ai mené diverses expériences en utilisant l'outil TouchDesigner, en explorant les possibilités offertes par les boucles de feedback. Pour cela, je me suis inspiré de différents tutoriels et je les ai modifiés afin d'obtenir de nouvelles formes et mouvements.",
      "Cette démarche m'a permis de découvrir de nouvelles façons de travailler avec TouchDesigner et de développer ma créativité en matière de design génératif.",
    ],
    gallery: [
      { type: "video", src: "https://www.dropbox.com/scl/fi/yednunovc9dgmsxl0i180/Donut-Text-ATSA-compress.mp4?rlkey=v2bl4ohkcx2f9ci0c9ofn5bou&raw=1" },
      { type: "video", src: "https://www.dropbox.com/scl/fi/3m8t5z4tbwiwvdu73apza/Liquid-Feedback-Compress.mp4?rlkey=t9ezdwh0aiu3bxgv92we7stkp&raw=1" },
    ],
  },
  streetFood: {
    title: "Distributeur Mystérieux — Street Food",
    tags: ["Design prospectif", "IA", "Interface"],
    desc: "De nouvelles formes de distributeurs alimentaires imaginées pour un futur proche : une interface générant des menus par IA, dans une coque transparente qui dévoile un intérieur plus proche du serveur informatique que de la cuisine de rue.",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/goao7xsgu7fq8uw0tw3i9/street-food.mp4?rlkey=eo7fik5g3e1iww9a6i9x7dm5p&st=13urpb9a&raw=1" },
    body: [
      "Dans ce projet explorant le thème de la Street Food, j'ai imaginé de nouvelles formes de distributeurs alimentaires qui pourraient voir le jour dans un futur proche.",
      "L'interface Homme-Machine, dotée d'un écran, propose une variété de menus générés par l'intelligence artificielle. Ces menus, souvent incohérents ou étranges, soulèvent des questions sur l'origine des ingrédients utilisés dans ces préparations. La coque transparente du distributeur dévoile l'intérieur de la machine, laissant entrevoir ses composants tout en stimulant l'imagination.",
      "En accentuant l'aspect étrange et automatisé de ce distributeur autonome, j'ai choisi de révéler son fonctionnement interne. Celui-ci évoque davantage un serveur informatique qu'une cuisine de rue traditionnelle, renforçant l'idée d'un futur hybride et intrigant.",
    ],
    gallery: [],
    music: [{ title: "Videogame", artist: "Ikaz Boi" }],
  },
  horsfer: {
    title: "Horsfer Media — Musique & Culture",
    tags: ["Vidéo", "Chef opérateur", "Motion design"],
    desc: "Projet associatif d'entretiens et de morceaux mettant en lumière des artistes locaux de Bretagne. Chef opérateur : caméra, lumière, montage, colorimétrie et motion design.",
    label: "https://img.youtube.com/vi/4XKlBPjL23U/hqdefault.jpg",
    hero: { type: "youtube", id: "4XKlBPjL23U" },
    body: [
      "Horsfer est un projet associatif que je mène avec des amis, dans lequel nous nous consacrons à la réalisation d'entretiens et de morceaux, mettant en lumière différents artistes locaux de la région Bretagne.",
      "En tant que chef opérateur pour le projet Horsfer, je suis responsable de l'aspect technique de la vidéo, de la manipulation de la caméra et du choix des plans, à l'éclairage des scènes pour créer une atmosphère visuelle adaptée à chaque artiste et à leur performance.",
      "Je m'occupe également de la post-production, en effectuant le montage en collaboration avec ma collègue, la colorimétrie pour donner une apparence professionnelle et harmonieuse à nos vidéos, et en réalisant certaines des animations en motion design pour ajouter du dynamisme à nos vidéos.",
    ],
    gallery: [{ type: "youtube", id: "y86T2_FEEXw" }],
    links: [{ label: "Horsfer Instagram", href: "https://www.instagram.com/horsfer/" }],
  },
  poppyAI: {
    title: "TouchDesigner X AI — Poppy Flower Generation",
    tags: ["TouchDesigner", "IA", "Live-coding"],
    desc: "La génération pas à pas d'une image par IA, du bruit de pixels jusqu'au résultat, animée en boucle puis transformée en composition audio-réactive présentée en live-coding aux Portes Logiques à Quimper.",
    label: "https://www.dropbox.com/scl/fi/l8be25bd8picpc0jps9kj/gird.jpg?rlkey=we7c1ehbglju5ge5pjo05hovi&raw=1",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/losjr2y1s4cfkxr7xsgly/poppy-ai-compress.mp4?rlkey=n3vfbuyg0zfbgo0ap2ahh0lnu&raw=1" },
    body: [
      "Pour ce projet, j'ai souhaité visualiser la génération étape par étape d'une image par une intelligence artificielle, en partant d'un bruit de pixels jusqu'à l'obtention d'une image réaliste.",
      "J'ai ensuite animé la séquence d'images obtenue pour créer une boucle.",
      "Cette animation m'a servi de matériel de base pour créer une composition audio-réactive dans TouchDesigner, que j'ai présentée lors d'une séance de live-coding aux Portes Logiques à Quimper.",
      "Cette démarche m'a permis d'explorer les possibilités offertes par les technologies d'intelligence artificielle en matière de création visuelle et de développer mes compétences en matière de design génératif et de live-coding.",
    ],
    gallery: [
      { type: "video", src: "https://www.dropbox.com/scl/fi/bnu9nlhlj4w4z2i2hk911/poppy-loop.mp4?rlkey=gp2cswbboz16a4fl6phnql9eh&raw=1" },
      { type: "image", src: "https://www.dropbox.com/scl/fi/l8be25bd8picpc0jps9kj/gird.jpg?rlkey=we7c1ehbglju5ge5pjo05hovi&raw=1" },
    ],
  },
  stageNovomax: {
    title: "Stage Novomax — Captation & Motion Design",
    year: 2022,
    tags: ["Stage", "Motion design", "Captation"],
    desc: "Stage de deuxième année de DN MADe au Novomax (Quimper) : vidéo motion design pour la saison Printemps 2022, aftermovies de concerts, interviews des professeurs et animations.",
    label: "https://img.youtube.com/vi/LEY8n3kAphY/hqdefault.jpg",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/blep5if2yzk82xi0g1yn3/Le-Novomax-Programmation-Printemps-2022.mp4?rlkey=c9gzhl0gwn75ytz016ii67x1f&st=slns0707&raw=1" },
    body: [
      "Dans le cadre de ma deuxième année de DN MADe, j'ai eu l'opportunité de réaliser un stage au Novomax à Quimper, un lieu de diffusion et de pratique des musiques actuelles. Pendant ce stage, j'ai pu travailler sur différentes missions dans les domaines du numérique et de la vidéo. J'ai notamment réalisé une vidéo en motion design, destinée aux réseaux sociaux, pour annoncer la nouvelle programmation de la saison Printemps 2022. Pour cela, j'ai repris les codes de la brochure afin de créer une vidéo cohérente avec l'identité visuelle du Novomax.",
      "J'ai également travaillé sur une série de vidéos, les \"Aftermovies\", pour lesquelles je filmais les différents concerts qui ont eu lieu pendant ma période de stage. J'étais ensuite en charge du montage de ces vidéos, afin de créer une courte séquence reprenant les moments forts de la soirée.",
      "Enfin, j'ai participé au tournage d'interviews des professeurs de musique du lieu, ainsi qu'au montage et à la réalisation d'animations. Ce stage m'a permis de développer mes compétences en matière de vidéo et de motion design, et de mettre en pratique les connaissances que j'ai acquises pendant mes études. J'ai également pu découvrir le fonctionnement d'un lieu de diffusion de musiques actuelles et travailler en équipe sur des projets concrets.",
    ],
    gallery: [
      { type: "video", src: "https://www.dropbox.com/scl/fi/trs6fkh1trgkd0yuwp7go/After-Movie-Stinky-Landmvrks.mp4?rlkey=ufvs4iuko4obv4ux538ppecfx&st=kmbpirxm&raw=1" },
      { type: "video", src: "https://www.dropbox.com/scl/fi/mwy5tn9f2erek1o64679k/Rendu-Arnaud-Le-Gou-fflec.mp4?rlkey=5o4h23yddoxafwmbppowueltk&st=9rm0qr99&raw=1" },
      { type: "youtube", id: "LEY8n3kAphY" },
      { type: "youtube", id: "ZpWV8skIQxM" },
    ],
    links: [
      { label: "Le Novomax — Site Web", href: "https://lenovomax.bzh/" },
      { label: "Le Novomax — Instagram", href: "https://www.instagram.com/novomax.quimper/" },
    ],
  },
  synthe: {
    title: "SYNTHé — Immersion Audiovisuelle",
    tags: ["Projet de diplôme", "DN MADe", "Audiovisuel"],
    desc: "Projet de fin d'études en DN MADe Numérique explorant l'immersion audiovisuelle liée à l'expérience musicale, à la croisée de la musique et du design numérique.",
    label: "https://www.dropbox.com/scl/fi/xnc7alg863d3q7rdksauw/Affiche-v2-compress.jpg?rlkey=sg43ewsxyg70ar97xbbewktdw&raw=1",
    hero: { type: "youtube", id: "1Tbjhi1TJeQ" },
    body: [
      "SYNTHé est mon projet de fin d'études en troisième année de DN MADE Numérique au Paraclet. Pour ce projet, j'ai choisi d'explorer l'immersion audiovisuelle en relation avec une expérience musicale. Mon objectif était de mettre en pratique les différentes notions que j'ai étudiées pendant mes trois années en DN MADE et d'en faire un projet personnel dans lequel je pouvais exprimer ma créativité et mes compétences.",
      "SYNTHé était l'occasion pour moi de combiner mes passions pour la musique et le design numérique, tout en mettant en pratique les connaissances que j'ai acquises pendant mes études. Ce projet m'a également permis d'explorer de nouveaux champs et de développer de nouvelles compétences en matière d'immersion audiovisuelle.",
    ],
    gallery: [
      { type: "image", src: "https://www.dropbox.com/scl/fi/xnc7alg863d3q7rdksauw/Affiche-v2-compress.jpg?rlkey=sg43ewsxyg70ar97xbbewktdw&raw=1" },
      { type: "video", src: "https://www.dropbox.com/scl/fi/9ih8bkbov4w65d72rygo8/SYNTH.mp4?rlkey=4l87id0dv0p80gpwyrl2lbs0c&raw=1" },
      { type: "image", src: "https://www.dropbox.com/scl/fi/28s2rcifklrtu3yhcxarm/Capture-TouchDesigner.png?rlkey=i1a6lzvt8a3xp07kuoczu8b9w&raw=1" },
    ],
  },
  instancing3d: {
    title: "TouchDesigner — 3D Instancing",
    tags: ["TouchDesigner", "Audio-réactif"],
    desc: "Des expérimentations d'instances d'objets 3D dans TouchDesigner, dont les mouvements, formes et vitesses sont modulés en temps réel par l'entrée audio.",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/oyzbr1zw5nz0wtcjyenok/instance-3d.mp4?rlkey=sycygks5tu886vnxpl0vfsos0&raw=1" },
    body: [
      "J'ai mené diverses expériences dans TouchDesigner en utilisant des instances d'objets en 3D.",
      "J'ai modulé les mouvements, les formes et la vitesse de ces objets en fonction de l'entrée audio.",
    ],
    gallery: [{ type: "video", src: "https://www.dropbox.com/scl/fi/2sl0lz5pdr2miax5kic4f/square-balls.mp4?rlkey=gf5l0u63pegtrf3ptf91b3a5e&raw=1" }],
  },
  rotoscopie: {
    title: "Rotoscopie",
    tags: ["Vidéo", "Rotoscopie"],
    desc: "Un montage vidéo travaillé image par image façon rotoscopie.",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/exwrv8xw6lzb0rt9ccnkv/roto.mp4?rlkey=ie15u6j3dvxqc0rr4uj50ccvd&raw=1" },
    body: ["Un montage vidéo travaillé image par image façon rotoscopie."],
    gallery: [],
  },
  aiExperiments: {
    title: "AI Experiments",
    tags: ["IA", "StreamDiffusion", "Deforum", "ComfyUI"],
    desc: "Trois expérimentations autour de l'IA générative vidéo : StreamDiffusion (rendu temps réel guidé par prompt), Deforum Morphing (morphing d'image par prompts successifs) et ComfyUI (animation d'images fixes, créatures mycorhize à la structure en nœuds).",
    label: "https://www.dropbox.com/scl/fi/qheld7j672wg3d75nyfnd/ComfyUI_00015_-1.webp?rlkey=1ok111kiib2uzwzo0t0r3xb2l&raw=1",
    hero: { type: "video", src: "https://www.dropbox.com/scl/fi/rt08zkyt1o5qgwkil49df/render-reel.mp4?rlkey=7hsg9tulsxygac9q7s87z1551&raw=1" },
    body: [
      "Trois expérimentations autour de l'IA générative vidéo, réunies ici en une seule bombe.",
      "StreamDiffusion — J'ai utilisé l'outil StreamDiffusion pour créer de nouvelles vidéos à partir d'une vidéo source. Cet outil permet un rendu en temps réel guidé par un prompt, ce qui m'a permis de générer rapidement de nouveaux contenus vidéo.",
      "Deforum Morphing — Dans cette expérience, j'ai utilisé l'outil Deforum pour générer des vidéos à partir d'un prompt composé de plusieurs prompts différents appliqués à une image clé définie. Cet outil permet de créer un morphing de l'image, en passant d'un prompt à un autre et en modifiant les formes et les couleurs.",
      "ComfyUI — StrangeEyes — J'ai utilisé l'outil ComfyUI pour créer des courtes vidéos animées à partir d'images fixes. Pour ce projet, j'ai généré en amont une série d'images sur le thème des mycorhizes en utilisant Automatic1111, puis donné vie à ces créatures grâce à la structure en nœuds de ComfyUI.",
    ],
    gallery: [
      { type: "video", src: "https://www.dropbox.com/scl/fi/yf2gu3df2kpz24pgutlsj/cyberpunk-nature.mp4?rlkey=oyly56p0iprpvual1lg79nsjt&raw=1" },
      { type: "video", src: "https://www.dropbox.com/scl/fi/erjnkru1izgjwucjxndws/reel.mp4?rlkey=nuyybf5so9q46woi2diqz9oaa&raw=1" },
      { type: "video", src: "https://www.dropbox.com/scl/fi/ux9x4ui85fvqgtchogeyd/deforum2.mp4?rlkey=yqquuliglhealtsjx8chjgkxh&raw=1" },
      { type: "video", src: "https://www.dropbox.com/scl/fi/61e5cllv5giofup0gfgdj/ComfyUI-StrangeEyes.mp4?rlkey=izxihrctx1yyuipusma2mqkz1&raw=1" },
      { type: "image", src: "https://www.dropbox.com/scl/fi/qheld7j672wg3d75nyfnd/ComfyUI_00015_-1.webp?rlkey=1ok111kiib2uzwzo0t0r3xb2l&raw=1" },
      { type: "image", src: "https://www.dropbox.com/scl/fi/noha211q5qhuoh348psv9/grid.jpg?rlkey=m64m8wplv4slm5pzoxtsmanci&raw=1" },
    ],
    links: [{ label: "StreamDiffusion — Github", href: "https://github.com/cumulo-autumn/StreamDiffusion" }],
  },
  vjingStrobokidz: {
    title: "VJing with StroboKidz",
    desc: "Projet à venir — contenu pas encore disponible.",
    comingSoon: true,
  },
  communsNumeriques: {
    title: "Communs Numériques - Mémoire et Projets",
    desc: "Projet à venir — contenu pas encore disponible.",
    comingSoon: true,
  },
  vrTagging: {
    title: "VR Tagging Experiment",
    desc: "Projet à venir — contenu pas encore disponible.",
    comingSoon: true,
  },
  digitalWriting: {
    title: "Digital Writing in TouchDesigner",
    desc: "Projet à venir — contenu pas encore disponible.",
    comingSoon: true,
  },
};
