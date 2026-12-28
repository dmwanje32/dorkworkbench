DorkWorkbench

A zero-backend Progressive Web App (PWA) for building structured Google dorks, launching searches across engines, logging research notes locally, and exporting Markdown reports—powered by a Python dork engine via PyScript/Pyodide.

Scope Note: DorkWorkbench is a query builder and research launcher, not a replacement for Shodan. Search engines only surface indexed pages and snippets; they do not perform active port scanning, banner grabbing, or continuous service fingerprinting.

Features

- Python Dork Compiler (`python/dork_engine.py`): Builds queries using `site:`, `intitle:`, `inurl:`, `intext:`, `filetype:`, `ext:`, `after:`, exclusions (`-`), and raw extras, including pipe-separated `OR` groups (e.g., `pdf|xls|csv`).
- Categorized preset packs (`python/presets.json`): Prebuilt dorks grouped into Common, Files, Logins, Admin, and Cameras:
  - Exposed Documents (`exposed-docs`)
  - Config / Env Clues (`env-configs`)
  - Index Directories (`dir-listings`)
  - Admin / Auth Portals (`login-portals`)
- Multi-Engine Launchers:** Generates search URLs for Google, DuckDuckGo, and Bing (with quick open/copy actions in the UI).
- Local Research Log & Export:** Saves queries, notes, and timestamps to `localStorage`, and exports findings as Markdown.
- Offline App Shell (`sw.js` & `manifest.webmanifest`):** Caches static assets for standalone PWA installation and static hosting (GitHub Pages, Cloudflare Pages, Netlify).

Project Structure
dork-workbench-pwa/
├── index.html
├── manifest.webmanifest
├── sw.js
├── styles.css
├── app.js
└── python/
    ├── dork_engine.py
    └── presets.json
