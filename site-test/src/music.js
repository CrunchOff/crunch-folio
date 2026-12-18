// Contenu du lecteur de musique (voir player.js) : morceaux et VST gratuits.
//
// ⚠ DONNÉES PROVISOIRES — à remplacer par les vrais morceaux / liens.
//   - TRACKS : les deux fichiers actuels sont des boucles de test générées
//     (assets/audio/test-*.wav). Préférer du .mp3 ou .ogg (bien plus léger).
//     Un fichier hors du site (Dropbox…) doit être autorisé par la CSP
//     (media-src dans index.html) — Dropbox l'est déjà.
//   - VSTS : noms et descriptions tirés des README des plugins ; `url` = lien de
//     téléchargement (laisser null tant qu'il n'existe pas : « lien à venir »).

export const TRACKS = [
  {
    title: "Boucle de test — Boom bap",   // PROVISOIRE
    artist: "CRUNCH",
    src: "assets/audio/test-beat.wav",
  },
  {
    title: "Boucle de test — Nappe",      // PROVISOIRE
    artist: "CRUNCH",
    src: "assets/audio/test-nappe.wav",
  },
];

export const VSTS = [
  {
    name: "OSP-TAPE-FI",
    desc: "Bande lo-fi : saturation, wow & flutter, souffle, usure, tape stop calé sur le tempo.",
    format: "VST3 + appli · Windows",
    url: null, // PROVISOIRE : lien de téléchargement
  },
  {
    name: "OSPCOMP",
    desc: "Compresseur optique, émulation du LA-2A (circuit de 1966).",
    format: "VST3 + appli · Windows",
    url: null, // PROVISOIRE : lien de téléchargement
  },
];
