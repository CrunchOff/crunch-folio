#!/usr/bin/env python3
"""Serveur local sans cache pour tester le site : chaque rechargement prend les fichiers à jour.

Usage (depuis la racine du projet) :
    python tools/serve.py                  -> site-test sur http://localhost:8000
    python tools/serve.py site 8001        -> site principal sur http://localhost:8001
    python tools/serve.py site 8000 --lan  -> accessible aussi depuis le réseau local (test sur téléphone)

Par défaut le serveur n'écoute que sur cette machine (127.0.0.1).
"""
import functools
import http.server
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
args = [a for a in sys.argv[1:] if not a.startswith("--")]
lan = "--lan" in sys.argv[1:]

folder = ROOT / (args[0] if args else "site-test")
if not folder.is_dir():
    sys.exit(f"Dossier introuvable : {folder}")
try:
    port = int(args[1]) if len(args) > 1 else 8000
except ValueError:
    sys.exit(f"Port invalide : {args[1]!r}")


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        super().end_headers()


handler = functools.partial(NoCache, directory=str(folder))
host = "" if lan else "127.0.0.1"
try:
    server = http.server.ThreadingHTTPServer((host, port), handler)
except OSError as e:
    sys.exit(f"Impossible d'ouvrir le port {port} (déjà utilisé ?) : {e}")
where = "réseau local" if lan else "cette machine seulement"
# texte ASCII-safe : print() plante en cp1252 si la sortie est redirigée sous Windows
print(f"{folder.name} -> http://localhost:{port}  ({where}, Ctrl+C pour arreter)", flush=True)
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
