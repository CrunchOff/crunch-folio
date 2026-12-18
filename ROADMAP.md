# Roadmap — CRUNCH FOLIO

Suivi des retours et des prochaines étapes du site. Ce fichier n'est pas publié
(seul `site/` est déployé). Statuts : `[ ]` à faire · `[~]` en cours · `[x]` fait.

## À faire

### [x] Page dédiée par projet au lieu de la fenêtre
- **Retour reçu (18/12/2026)** : la fenêtre par-dessus la scène donnait un aspect
  « fiche produit / e-commerce ».
- **Prototype validé (18/12/2026)** : page « moniteur de surveillance » avec sa propre
  adresse `#/projet/<id>`. En ligne depuis le 18/12/2026.
- **Retouches demandées avant mise en ligne** :
  - [x] Barre en bas du rayon (après clic sur une bombe) un peu plus grosse, avec
    **seulement le nom du projet** : retirer le nom de la bombe (« HOME DECO —
    PINK ROSE »), qui embrouille et prend de la place.
  - [x] Cadrage caméra à la sélection (réglable avec `index.html?debug=cadrage`) : se décaler vers la droite pour avoir plus la
    télé dans le champ, en gardant une partie de l'étagère.
  - [x] Bug mobile des vidéos YouTube (1/4 du rectangle) : vient de l'émulateur
    téléphone de Chrome, pas du site. À confirmer sur un vrai téléphone.

#### [~] Crédits musique sur les projets
- Champ `music` ajouté aux projets, affiché sur la page projet.
- Afficher le crédit de la musique utilisée dans certaines vidéos de projet.
- Distributeur Mystérieux : « Videogame » de Ikaz Boi.
- D'autres crédits à ajouter (liste à fournir).

#### [x] Son des vidéos quand on scrolle (page projet)
- Retour 18/12/2026 : la 1re vidéo continuait avec le son quand on descendait voir
  les autres.
- En ligne depuis le 19/12/2026 (`src/mediaFocus.js`) : une vidéo qui sort de l'écran baisse
  le son en fondu puis se met en pause (vidéos et YouTube). Une seule vidéo joue avec
  le son à la fois.
- Son activé : les vidéos de la galerie démarrent avec le son au clic sur play ; la
  vidéo principale démarre avec le son quand on vient du rayon (clic sur « Voir le
  projet »), muette quand on arrive par un lien direct (règle des navigateurs).

#### [x] Clignotement « ● REC » saccadé (page projet)
- Dans le bandeau du haut de la page projet, le « ● REC » rouge clignote par à-coups :
  l'animation `recBlink` utilise `steps(2)` (`css/project-page.css`), donc l'opacité saute
  d'un coup au lieu de varier.
- Fait : passé en `ease-in-out` (ex. `animation: recBlink 1.6s ease-in-out infinite`)
  pour une pulsation fluide. En ligne depuis le 19/12/2026.

### Contenu des projets

#### [ ] Compléter les projets manquants (textes et surtout visuels)
- Sans visuel ni vrai texte (texte provisoire de 47 caractères) :
  `vjingStrobokidz`, `communsNumeriques`, `vrTagging`, `digitalWriting`.
- Texte très court et pas de galerie : `rotoscopie`.
- Pas de galerie : `streetFood`. Une seule image : `horsfer`, `instancing3d`.
- Données dans `site/src/projects.js`.
- 18/12/2026 : les propositions de contenu trouvées dans tes dossiers ne conviennent
  pas. Tu fourniras toi-même textes et visuels.

#### [ ] Dates des projets — **dates à fournir par toi**
- Afficher la date (au moins l'année) de chaque projet.
- Le champ `year` existe déjà dans `site/src/projects.js` : il s'affiche en premier
  dans les étiquettes, sous le titre de la page projet. Seul Stage Novomax en a une
  (2022).
- Pistes : l'afficher aussi en plus visible (ex. « DOSSIER 04 / 15 — 2023 » dans le
  bandeau du haut, ou à côté du titre), et éventuellement trier les projets par date.

#### [ ] Visuel pour l'aperçu télé de Horsfer Media — **à fournir par toi**
- Au survol d'une bombe, la télé du décor joue la vidéo du projet. Horsfer n'a que
  des vidéos YouTube, que la télé ne peut pas lire (elle affiche « PAS D'APERÇU ») :
  il faut un fichier vidéo (mp4 court, en boucle), déclaré dans le champ `preview`
  du projet (`site/src/projects.js`).

#### [ ] Ajouter de nouveaux projets
- **Visiophare** (stage de DSAA) : à ajouter à la liste des projets. Textes, visuels
  et date à fournir par toi.
- Créer le projet dans `site/src/projects.js`, puis le relier à une bombe
  (entrée `CANS` dans `site/src/config.js`). Prévoir de la place sur le rayon
  si les 19 bombes ne suffisent plus.

### Musique

#### [~] Lecteur de musique « fun »
- Prototype « CRUNCH·POD » (dans `site-test` seulement, pas en ligne) : bonne base, mais trop
  copie conforme d'un iPod.
- [ ] Le repenser moins littéral, pour qu'il soit **plus petit et discret** tout en
  restant dans l'esthétique (VHS, surveillance, boutique de bombes).

#### [ ] Ajouter des musiques
- Ajouter des morceaux au lecteur. Héberger les fichiers (voir « médias hors
  Dropbox ») et vérifier la CSP (`media-src`).

#### [ ] Section VST gratuits dans le lecteur
- Dans la partie lecteur de musique, une section qui présente les VST gratuits
  que tu as faits, avec lien de téléchargement.

### Décor

#### [ ] Nouveaux éléments de décor
- Un vélo, et d'autres objets pour enrichir la boutique.
- Pipeline : modélisation / bake dans Blender (`tools/bake_decor.py`), puis
  `tools/replace_decor_texture.py` (textures 3072 px max). Surveiller le poids
  et les appels de dessin.

#### [ ] Refaire la texture mauve / bleu des murs — **tu t'en occupes**
- Les 6 propositions générées (18/12/2026) ne conviennent pas. Tu la referas toi-même.

### [ ] Adresse email dédiée
- Le lien EMAIL ouvre encore le gmail perso. Créer `contact@crunchfolio.com`
  (transfert vers le gmail, ex. ImprovMX) puis changer `CONTACT_EMAIL` dans
  `site/src/config.js`.

### [ ] Héberger les médias hors Dropbox
- ~40 vidéos/images en lien Dropbox : risque de coupure si trop de trafic.
  Pistes : dépôt GitHub (si léger), Cloudflare R2, Bunny.

### [ ] Sécuriser le domaine et les comptes
- Vérification du domaine dans le profil GitHub (TXT `_github-pages-challenge-…`).
- iwantmyname : verrou de transfert, renouvellement auto, 2FA, WHOIS privacy.
- GitHub : 2FA, « Keep my email addresses private ».

## Fait
- [x] 18/12/2026 — Nouveau site en ligne sur crunchfolio.com (GitHub Pages via Actions).
- [x] 18/12/2026 — Sécurité (CSP, SRI, debug local uniquement) et performances.
- [x] 18/12/2026 — Email retiré du HTML, favicon logo ovale.
- [x] 18/12/2026 — Page dédiée par projet, légende du rayon, nouveau cadrage, crédits musique.
- [x] 19/12/2026 — Barre du rayon agrandie (nom du projet seul), cadrage caméra décalé vers la
  télé (réglages via `?debug=cadrage` : FOV, recul, fisheye), crédit « Videogame » de Ikaz Boi.
- [x] 19/12/2026 — Page projet : son des vidéos en fondu puis pause au scroll, son au clic,
  une seule vidéo sonore à la fois ; « ● REC » qui pulse en douceur.
- [x] 19/12/2026 — Roadmap : dates des projets, aperçu télé Horsfer, Visiophare (stage DSAA) notés.
