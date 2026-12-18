# CRUNCH FOLIO — portfolio 3D

## Organisation

```
portfolio 3d/
├─ site/        ← UNIQUEMENT ce qui est mis en ligne (déployer ce dossier tel quel)
│  ├─ index.html
│  ├─ css/style.css
│  ├─ fonts/            DINdong (woff2 + woff), Open Sans Bold (écrans de la télé)
│  ├─ assets/
│  │  ├─ models/        armoire.glb, spray.glb (tools/optimize_assets.py), decor.glb (tools/bake_decor.py)
│  │  └─ textures/      labels/ (étiquettes), stamps/ (tampons), tv/ (écrans de la télé)
│  └─ src/
│     ├─ main.js        point d'entrée (chargement, erreurs, touche Échap)
│     ├─ config.js      réglages de la scène : bombes (CANS), caméra, effets, lumières…
│     ├─ projects.js    contenu des projets affichés dans le panneau
│     ├─ ui.js          HUD / DOM (panneau, survol, chargement, tampon spray)
│     ├─ debug.js       panneau de réglages (index.html?debug)
│     └─ scene/
│        ├─ SprayShelfScene.js  orchestration, interactions, boucle d'animation
│        ├─ shelf.js            armoire, détection des étagères, remplissage
│        ├─ decor.js            sol, murs et objets de decor.glb
│        ├─ screen.js           télé : neige, vidéo des projets, écrans d'interface
│        ├─ materials.js        cel-shading + contours
│        ├─ environment.js      fond, brouillard, lumières
│        ├─ postfx.js           effet VHS (aberration, grain, trames, flou) + étalonnage
│        └─ shaders.js          shaders de trames et d'étalonnage
├─ site-test/   ← copie d'essai du site, pour tester sans toucher à site/
├─ sources/     ← fichiers de travail, jamais publiés
│  ├─ blender/        portfolioidee.blend
│  ├─ exports-glb/    exports Blender bruts (dont "armoire texture.glb" et spray.glb)
│  ├─ photoshop/      tous les .psd
│  ├─ textures/       étiquettes HD (2048 px), étiquette d'armoire, tampons HD, gifs, photos
│  ├─ typo/           DINdong (sources, otf/ttf, PDF)
│  ├─ references/     disposition, rendu, palette
│  └─ archive/        site avant la refonte (30/11/2026) et avant le décor (15/12/2026)
└─ tools/
   ├─ serve.py             serveur local sans cache
   ├─ optimize_assets.py   régénère étiquettes, tampons, armoire et bombe dans site/assets/
   ├─ recolor_pot.py, arrange_pots.py, bake_decor.py, replace_decor_texture.py   chaîne du décor
```

## Travailler sur le site

- Tester en local (les modules ES ne marchent pas en `file://`) :
  `python tools/serve.py site` → site principal sur http://localhost:8000, sans cache navigateur
  (`python tools/serve.py` seul sert `site-test/`, la copie d'essai).
- `index.html?debug` : panneau de réglages (luminosité, éclairage, fond, étalonnage) ;
  « Copier les réglages » donne les blocs à coller dans `src/config.js`.
- `index.html?debug` expose la scène dans la console (`window.app`).
- Ajouter / modifier un projet : `site/src/projects.js`, puis le relier à une
  bombe via le champ `project` d'une entrée `CANS` dans `site/src/config.js`.

## Après un nouvel export Blender ou une retouche d'étiquette

1. Exporter / enregistrer dans `sources/` (mêmes noms de fichiers).
2. `python tools/optimize_assets.py` (nécessite Pillow : `pip install pillow`).
3. Nouvelle étiquette ? L'ajouter au dictionnaire `LABELS` du script et à `TEX`
   dans `config.js`.

## Décor (sol, murs, pots, cartons, télé)

Source : `à trier/scène_pots.blend` (scène de l'utilisateur + pots en gamme sur les
deux étagères du haut). Chaîne complète, depuis la racine, avec Blender en ligne de commande :

1. Couleurs des pots : `python tools/recolor_pot.py "à trier/Pot Peinture.png" sources/textures/pots-etiquettes`
   (ou retoucher directement les PNG de `sources/textures/pots-etiquettes/`).
2. Placement en gamme : `blender -b "à trier/scène.blend" --python tools/arrange_pots.py -- sources/textures/pots-etiquettes "à trier/scène_pots.blend"`
   (couleurs par étagère : liste `SHELVES` ; `SEED` = tirage de la disposition, le changer pour en obtenir une autre).
3. Bake + export : `blender -b "à trier/scène_pots.blend" --python tools/bake_decor.py -- 4096 4096 2 1024` (~20 min),
   puis copier `sources/exports-glb/decor.glb` dans `site/assets/models/` (et `site-test/assets/models/`).
   Si seuls les pots ont bougé : ajouter `reuse` à la fin de la commande (réutilise les textures cuites, ~1 min).
4. Retouche d'une texture cuite sans refaire le bake : modifier le PNG dans
   `sources/textures/decor/` (ou `decor/pots/`), puis `python tools/replace_decor_texture.py`.

## Notes

- three.js 0.164.1 est chargé depuis jsDelivr via l'importmap d'`index.html`.
- Les vidéos/images des projets sont hébergées sur Dropbox et YouTube (liens
  dans `projects.js`) : si un lien Dropbox est régénéré, il faut le mettre à jour ici.
