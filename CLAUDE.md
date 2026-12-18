# CLAUDE.md

Portfolio 3D ("CRUNCH FOLIO" / Boutique Spray 3D) — static site, vanilla ES modules,
three.js 0.164.1 loaded from jsDelivr via an importmap in `index.html`. No npm, no build step.
See README.md for the full layout.

## Commands

- Dev server (no cache): `python tools/serve.py site` → http://localhost:8000
  (`python tools/serve.py` alone serves `site-test/`).
- Regenerate assets after a Blender export / label edit: `python tools/optimize_assets.py` (needs Pillow).
- Syntax check a module: `node --check site/src/<file>.js`
- No test suite, linter or typecheck exists — verify visually in the browser.
- Tuning panel: open `index.html?debug` (also exposes `window.app` in the console).

## Repo notes

- `site/` is the deployable folder, deployed as-is. `site-test/` is a scratch copy for experiments.
- `sources/` and `à trier/` are heavy working files, never committed.
- New project: edit `site/src/projects.js`, then link it from a `CANS` entry in `site/src/config.js`.
- Only stop the server process you started (by PID). Never kill every `python.exe` — the user runs their own dev server.
