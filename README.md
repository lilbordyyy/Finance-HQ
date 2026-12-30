<div align="center">

# Finance HQ

<p><strong>Dark-mode BDT &amp; bKash personal finance system for Notion Free — desktop and mobile.</strong></p>

[![CI](https://img.shields.io/github/actions/workflow/status/lilbordyyy/Finance-HQ/pages.yml?branch=main&style=flat-square&label=CI&logo=githubactions&logoColor=E6EDF3&labelColor=0D1117)](https://github.com/lilbordyyy/Finance-HQ/actions/workflows/pages.yml)
[![CodeQL](https://img.shields.io/github/actions/workflow/status/lilbordyyy/Finance-HQ/github-code-scanning/codeql?style=flat-square&label=CodeQL&logo=github&logoColor=E6EDF3&labelColor=0D1117)](https://github.com/lilbordyyy/Finance-HQ/actions/workflows/github-code-scanning/codeql)
[![Release](https://img.shields.io/github/v/release/lilbordyyy/Finance-HQ?style=flat-square&label=Release&logo=github&logoColor=E6EDF3&labelColor=0D1117&color=1F6FEB)](https://github.com/lilbordyyy/Finance-HQ/releases)
[![Platform](https://img.shields.io/badge/Platform-Notion%20Free-8957E5?style=flat-square&logo=notion&logoColor=E6EDF3&labelColor=0D1117)](https://lilbordyyy.github.io/Finance-HQ/)
[![Live](https://img.shields.io/badge/Live-GitHub%20Pages-1F6FEB?style=flat-square&logo=githubpages&logoColor=E6EDF3&labelColor=0D1117)](https://lilbordyyy.github.io/Finance-HQ/)
[![License](https://img.shields.io/badge/License-MIT%20(Storefront)-30363D?style=flat-square&labelColor=0D1117)](LICENSE)

<p><a href="https://lilbordyyy.github.io/Finance-HQ/">Live Storefront (EN)</a> · <a href="https://lilbordyyy.github.io/Finance-HQ/bn/">বাংলা সংস্করণ (BN)</a> · <a href="#faq">FAQ</a> · <a href="#guides">Guides</a> · <a href="#license-split">License Split</a></p>

<img src="assets/preview-desktop.webp" width="860" alt="Finance HQ dark-mode desktop dashboard">

</div>

## Highlights

- **Notion Free Friendly:** 7 linked modules, formula-driven KPI cards, and strictly 1 native expense chart.
- **Interactive Live Demo (`#demo`):** Test Quick Add income, expenses, bKash cash-out fees (1.85% Agent / 1.49% ATM & Priyo), and bank transfers directly in the storefront before buying.
- **Desktop + Mobile Ready:** Compact Feed views and quick-add buttons built for phones and wide screens.
- **Dual Pricing:** **৳199** one-time via bKash (Bangladesh, manual delivery in 2–6 hours) · **$3.99 USD** one-time via Polar.sh (International, instant delivery).
- **English & Bangla Storefronts:** Static English (`/`) and Bangla (`/bn/`) pages with symmetric `hreflang` SEO metadata and a header `EN | বাংলা` switcher on desktop and mobile.
- **Generated Static Pages:** Shared Node templates and locale JSON build the committed `index.html` and `bn/index.html`. CI checks generated output for drift and runs the shared HTML, SEO, CSP, and XML verifier.
- **This Repository:** Hosts the static GitHub Pages storefront (`index.html`, `bn/index.html`, `styles.css`, `lightbox.js`, `demo.js`, WebP previews), verified in CI with Playwright, `@axe-core/playwright` (WCAG 2.2 AA), and Lighthouse CI (`Performance >= 0.95`, `Accessibility/Best Practices/SEO = 1.0`, `CLS <= 0.05`).

## Quick Start

- **View Live Storefront (English):** https://lilbordyyy.github.io/Finance-HQ/
- **View Live Storefront (বাংলা):** https://lilbordyyy.github.io/Finance-HQ/bn/
- **Build Both Static Routes:**

```powershell
npm run build
```

- **Check Generated Pages and Run the Shared Verifier:**

```powershell
npm run build -- --check
npm run verify
```

- **Run Storefront Unit and Source Checks:**

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\check.ps1
```

- **Run Multi-Route Browser, Axe, and Lighthouse QA:**

```powershell
npm ci
npx playwright install chromium
npm run test:browser
npm run test:lighthouse
```

Browser and Lighthouse checks cover both `/` and `/bn/` at desktop and mobile sizes.

## Guides

<a id="faq"></a>
<details>
<summary><strong>FAQ</strong></summary>

**What is Finance HQ?**
It is a ready-to-use personal finance tracker built for Notion Free, made for tracking BDT, bKash, bank accounts, budgets, and savings on desktop and phone.

**Do I need a paid Notion plan?**
No. It is built for the Notion Free plan and uses 1 native chart so you never hit Notion's free-tier limits.

**Do I need to download code from this GitHub page?**
No. This repo only hosts the website. Open the [Live Storefront](https://lilbordyyy.github.io/Finance-HQ/) to preview and get the Notion template.

**How do I pay and receive the template?**
Bangladesh buyers pay ৳199 one-time via bKash (delivered by email in 2–6 hours). International buyers pay $3.99 USD one-time via Polar.sh for instant delivery.

**Is my financial data shared with anyone?**
No. Once you duplicate the template into your own Notion workspace, your numbers stay private inside your Notion account.

</details>

<a id="license-split"></a>
<details>
<summary><strong>License Split</strong></summary>

- **Storefront Code:** MIT License — Copyright (c) 2026 lilbordyyy. See [LICENSE](LICENSE).
- **Finance HQ Notion Template:** All Rights Reserved / Personal Use Only. Verified buyers may duplicate and use their private copy personally, but may not resell, redistribute, or share the duplicate link.

</details>

---

<div align="center">

**Built by [lilbordyyy](https://github.com/lilbordyyy)** · [Contributing](https://github.com/lilbordyyy/.github/blob/main/CONTRIBUTING.md) · [MIT License (Storefront)](LICENSE) · [Live Storefront](https://lilbordyyy.github.io/Finance-HQ/)

<sub>Built and tested with help from Google Antigravity.</sub>

</div>
