# Roadmap — CRUNCH FOLIO

Suivi des retours et des prochaines étapes du site. Ce fichier n'est pas publié
(seul `site/` est déployé). Statuts : `[ ]` à faire · `[~]` en cours · `[x]` fait.

## À faire

### [ ] Page dédiée par projet au lieu de la fenêtre
- **Retour reçu (18/12/2026)** : au clic sur une bombe, le projet s'ouvre dans une
  fenêtre par-dessus la scène. Ça donne un aspect « fiche produit / e-commerce ».
  Mieux vaudrait une vraie page dédiée au projet.
- **Aujourd'hui** : panneau `#info-modal` rempli par `setSelected()` dans
  `site/src/ui.js`, données dans `site/src/projects.js`.
- **Pistes à trancher** :
  - Une page par projet avec sa propre URL (`/projets/<id>/` ou `#/projet/<id>`),
    partageable et indexable, avec retour vers la scène (bouton + flèche retour
    du navigateur).
  - Transition depuis la 3D : la bombe sort du rayon, puis bascule vers la page
    plein écran (garder l'effet tampon spray comme transition ?).
  - Mise en page éditoriale plutôt que fiche : grande image / vidéo, texte, galerie,
    projet suivant / précédent.
  - Ne pas recharger la scène 3D à chaque aller-retour (routage côté client ou
    scène gardée en mémoire).
- **Points d'attention** : la CSP (pas de nouvelle source externe sans l'ajouter),
  le flux site-test → site, mobile.

### Contenu des projets

#### [ ] Compléter les projets manquants (textes et surtout visuels)
- Sans visuel ni vrai texte (texte provisoire de 47 caractères) :
  `vjingStrobokidz`, `communsNumeriques`, `vrTagging`, `digitalWriting`.
- Texte très court et pas de galerie : `rotoscopie`.
- Pas de galerie : `streetFood`. Une seule image : `horsfer`, `instancing3d`.
- Données dans `site/src/projects.js`.

#### [ ] Ajouter de nouveaux projets
- Créer le projet dans `site/src/projects.js`, puis le relier à une bombe
  (entrée `CANS` dans `site/src/config.js`). Prévoir de la place sur le rayon
  si les 19 bombes ne suffisent plus.

### Musique

#### [ ] Lecteur de musique « fun », type lecteur MP3
- Une interface qui colle à l'esthétique actuelle (VHS, caméra de surveillance,
  boutique de bombes) : un objet type baladeur MP3 / lecteur rétro.
- À trancher : objet 3D dans la scène ou interface en surimpression, lecture
  automatique ou non (les navigateurs bloquent le son sans clic), réglage du volume.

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

#### [ ] Refaire la texture mauve / bleu des murs
- La texture actuelle (ondulations mauve et bleu) ne convainc pas : trouver
  quelque chose de mieux.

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
