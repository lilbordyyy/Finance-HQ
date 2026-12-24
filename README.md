# Finance HQ

Storefront website for **Finance HQ**, a BDT & bKash personal finance system for Notion Free (desktop and mobile, ৳199 one-time).

Repository: `https://github.com/lilbordyyy/Finance-HQ`  
Live storefront URL (after launch): `https://lilbordyyy.github.io/Finance-HQ/`

Built with plain HTML and CSS so it deploys straight to GitHub Pages with no build step.

## Structure
- `index.html` — Landing page markup, SEO/Open Graph tags, desktop and mobile preview frames, feature breakdown, bKash order steps, and FAQ
- `styles.css` — Responsive dark-mode stylesheet (phones 360px–430px through 1080p desktop)
- `assets/` — Placeholder folder for `preview-desktop.png` and `preview-mobile.png`
- `.github/workflows/ci.yml` — Checks required files, privacy patterns, and basic HTML structure on push and PR
- `LICENSE` — MIT License for storefront source code only

## Local Preview
Open `index.html` directly in a browser, or serve this folder locally:

```bash
python -m http.server 8765
```

Then visit `http://localhost:8765/`.

## Pre-Launch Checklist (Milestone 2)
1. Replace `https://forms.gle/REPLACE_WITH_ORDER_FORM` in `index.html` with your Order Google Form link (keep your bKash number inside the form, never in this repo).
2. Replace `https://forms.gle/REPLACE_WITH_SUPPORT_FORM` in `index.html` with your Support Google Form link (show your backup Discord handle after form submission and in delivery emails).
3. Save dark-mode Notion screenshots to `assets/preview-desktop.png` and `assets/preview-mobile.png`, then swap the fallback preview blocks in `index.html` using the comment inside `.preview-stage`.
4. Confirm CI is green, flip the repository public when ready, and enable **Settings → Pages → Deploy from a branch (`main` / `/root`)**.

## License Split
- **Storefront Code (this repository):** MIT License — Copyright (c) 2026 lilbordyyy. See [LICENSE](LICENSE).
- **Finance HQ Notion Template:** All Rights Reserved / Personal Use Only. Verified buyers may duplicate and use their private copy personally, but may not resell, redistribute, or share the duplicate link.

Built and tested with help from Google Antigravity.
