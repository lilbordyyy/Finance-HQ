# Finance HQ

Storefront website for **Finance HQ**, a BDT & bKash personal finance system for Notion Free (৳199 one-time via bKash in Bangladesh, or $3.99 USD via Polar.sh internationally).

Repository: `https://github.com/lilbordyyy/Finance-HQ`  
Live storefront URL: `https://lilbordyyy.github.io/Finance-HQ/`

Built with plain HTML and CSS so it deploys straight to GitHub Pages with no build step.

## Structure
- `index.html` — Landing page markup, SEO/Open Graph/JSON-LD tags, preview frames with click-to-zoom, feature breakdown, dual pricing (bKash + Polar.sh), and FAQ
- `styles.css` — Responsive dark-mode stylesheet (phones 320px–430px through 1080p desktop)
- `assets/` — Branded SVG favicon (`favicon.svg`) and dark-mode Notion previews (`preview-desktop.png`, `preview-mobile.png`, `preview-accounts-chart.png`)
- `.github/workflows/ci.yml` — Checks required files, preview PNGs, privacy patterns, placeholders, and HTML structure on push and PR
- `LICENSE` — MIT License for storefront source code only

## Local Preview
Open `index.html` directly in a browser, or serve this folder locally:

```bash
python -m http.server 8765
```

Then visit `http://localhost:8765/`.

## Deployment
Deployed directly from `main` (`/root`) via GitHub Pages at `https://lilbordyyy.github.io/Finance-HQ/`.

## License Split
- **Storefront Code (this repository):** MIT License — Copyright (c) 2026 lilbordyyy. See [LICENSE](LICENSE).
- **Finance HQ Notion Template:** All Rights Reserved / Personal Use Only. Verified buyers may duplicate and use their private copy personally, but may not resell, redistribute, or share the duplicate link.

Built and tested with help from Google Antigravity.
