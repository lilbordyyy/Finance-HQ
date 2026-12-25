# Finance HQ

Storefront website for **Finance HQ**, a BDT & bKash personal finance system for Notion Free (৳199 one-time via bKash in Bangladesh, or $3.99 USD via Polar.sh internationally).

Repository: `https://github.com/lilbordyyy/Finance-HQ`  
Live storefront URL: `https://lilbordyyy.github.io/Finance-HQ/`

Built with plain HTML and CSS so it deploys straight to GitHub Pages with no build step.

## Structure
- `index.html` — Landing page markup, CSP/SEO/Open Graph/JSON-LD tags, preview frames, feature breakdown, dual pricing (bKash + Polar.sh), and FAQ
- `styles.css` — Responsive dark-mode stylesheet (phones 320px–430px through 1080p desktop)
- `lightbox.js` — Vanilla JS controller for the native `<dialog>` screenshot zoom preview (no frameworks or build step)
- `assets/` — Self-contained SVG favicon (`favicon.svg`) and dark-mode Notion previews (`preview-*.webp` + fallback `preview-*.png`)
- `scripts/check.ps1` — Local Windows PowerShell pre-push checks mirroring CI
- `.github/workflows/ci.yml` — Checks required files, privacy patterns, placeholders, `srcset`/fragments, XML, and JSON-LD on push and PR
- `.gitattributes` — Consistent LF/CRLF line endings across Windows, macOS, and Linux
- `LICENSE` — MIT License for storefront source code only

## Local Preview
Open `index.html` directly in a browser, use VS Code Live Server, or run a local server:

**Windows 11 (fresh machine):**
```powershell
py -m http.server 8765
```
*(If `py` is not installed, open `index.html` directly in your browser or use VS Code Live Server. Do not rely on bare `python`, which opens the Microsoft Store alias on fresh Windows 11.)*

**macOS / Linux:**
```bash
python3 -m http.server 8765
```

Then visit `http://localhost:8765/`.

## Local Pre-Push Check (Windows)
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\check.ps1
```

## Deployment
Deployed directly from `main` (`/root`) via GitHub Pages at `https://lilbordyyy.github.io/Finance-HQ/`.

## License Split
- **Storefront Code (this repository):** MIT License — Copyright (c) 2026 lilbordyyy. See [LICENSE](LICENSE).
- **Finance HQ Notion Template:** All Rights Reserved / Personal Use Only. Verified buyers may duplicate and use their private copy personally, but may not resell, redistribute, or share the duplicate link.

Built and tested with help from Google Antigravity.
