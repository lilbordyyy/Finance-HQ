# Finance HQ

Storefront website for **Finance HQ**, a BDT & bKash personal finance system for Notion Free (desktop and mobile, ৳199 one-time).

Repository: `https://github.com/lilbordyyy/Finance-HQ`  
Live storefront URL: `https://lilbordyyy.github.io/Finance-HQ/`

Built with plain HTML and CSS so it deploys straight to GitHub Pages with no build step.

## Structure
- `index.html` — Landing page markup, SEO/Open Graph tags, desktop and mobile preview frames, feature breakdown, bKash order steps, and FAQ
- `styles.css` — Responsive dark-mode stylesheet (phones 360px–430px through 1080p desktop)
- `assets/` — Dark-mode desktop and mobile Notion previews (`preview-desktop.png`, `preview-mobile.png`)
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
