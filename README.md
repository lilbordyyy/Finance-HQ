<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/hero-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/hero-light.svg">
  <img src="docs/hero-dark.svg" width="880" alt="Finance HQ dual-theme storefront overview">
</picture>

<p>
  <a href="https://github.com/lilbordyyy/Finance-HQ/releases"><img src="https://img.shields.io/github/v/release/lilbordyyy/Finance-HQ?style=flat&amp;label=Release&amp;labelColor=0D1117&amp;color=F5C451" alt="Latest release"></a>
  <a href="https://github.com/lilbordyyy/Finance-HQ/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/lilbordyyy/Finance-HQ/ci.yml?branch=main&amp;style=flat&amp;label=CI&amp;labelColor=0D1117&amp;color=30D158" alt="CI status"></a>
  <a href="https://github.com/lilbordyyy/Finance-HQ/security/code-scanning"><img src="https://github.com/lilbordyyy/Finance-HQ/actions/workflows/github-code-scanning/codeql/badge.svg" alt="CodeQL status"></a>
  <a href="#license-split"><img src="https://img.shields.io/badge/License-MIT%20%2F%20dual-FF453A?style=flat&amp;labelColor=0D1117" alt="License: MIT / dual"></a>
</p>

<p><a href="https://lilbordyyy.github.io/Finance-HQ/">Live Storefront (EN)</a> · <a href="https://lilbordyyy.github.io/Finance-HQ/bn/">বাংলা সংস্করণ (BN)</a> · <a href="#highlights">Highlights</a> · <a href="#quick-start">Quick Start</a> · <a href="#faq">FAQ</a> · <a href="#license-split">License Split</a></p>

</div>

Track your BDT, bKash, bank accounts, loans, and savings in Notion Free on desktop and phone. You can preview the storefront in English or Bangla, test the live BDT calculator, and switch between dark and light themes.

## Highlights

| Area | What you get | Status |
| :--- | :--- | :--- |
| **Live Storefront** | English ([EN](https://lilbordyyy.github.io/Finance-HQ/)) and Bangla ([BN](https://lilbordyyy.github.io/Finance-HQ/bn/)) routes, Light/Dark theme toggle, and 4 cropped Notion previews. | ![Live](https://img.shields.io/badge/live-30D158?style=flat&labelColor=0D1117) |
| **Notion Free System** | 7 linked modules, formula KPI cards, and 1 native expense chart so you stay within Notion Free limits. | ![Verified](https://img.shields.io/badge/verified-30D158?style=flat&labelColor=0D1117) |
| **Interactive Demo** | `#demo` lets you test Quick Add income, expenses, bKash cash-out fees (1.85% Agent / 1.49% ATM &amp; Priyo), and bank transfers in your browser. | ![Live](https://img.shields.io/badge/live-30D158?style=flat&labelColor=0D1117) |
| **Pricing** | **৳199** one-time via bKash in Bangladesh (2–6 hour email delivery) or **$3.99 USD** one-time via Polar.sh (instant international delivery). | ![Live](https://img.shields.io/badge/live-30D158?style=flat&labelColor=0D1117) |
| **Build &amp; QA Gates** | Shared Node templates + locale JSON build `index.html` and `bn/index.html`, checked by `verify-site.js`, `check.ps1`, Playwright + Axe (WCAG 2.2 AA), and Lighthouse CI. | ![Verified](https://img.shields.io/badge/verified-30D158?style=flat&labelColor=0D1117) |

> [!TIP]
> Want to try the numbers before buying? Open the [Live Storefront](https://lilbordyyy.github.io/Finance-HQ/#demo) and test income, expenses, and bKash fees right in your browser tab.

## Quick Start

> [!NOTE]
> You do not need to clone this repo just to use the Notion template. Use these commands only if you want to build or test the storefront site locally on Windows or Linux.

```powershell
# Build both static routes
npm run build

# Check generated output and run HTML/SEO/CSP/XML verifier
npm run build -- --check
npm run verify

# Run unit and PowerShell source checks
powershell -NoProfile -ExecutionPolicy Bypass -File .\scripts\check.ps1

# Run multi-route browser, Axe, and Lighthouse QA
npm ci
npx playwright install chromium
npm run test:browser
npm run test:lighthouse
```

## Guides

<a id="faq"></a>
<details>
<summary><strong>FAQ</strong></summary>

**What is Finance HQ?**<br>
It is a ready-to-use personal finance tracker built for Notion Free. You can track BDT, bKash, bank accounts, budgets, loans, and savings on desktop and phone.

---

**Do I need a paid Notion plan?**<br>
**No.** Finance HQ uses 1 native expense chart so you never hit Notion Free limits.

---

**Do I need to download code from GitHub?**<br>
**No.** This repo only hosts the storefront website. Open the [Live Storefront](https://lilbordyyy.github.io/Finance-HQ/) to preview and get the Notion template.

---

**How do I pay and get the template?**<br>
- **Bangladesh:** Pay **৳199** one-time via bKash. You receive the duplicate link by email in 2–6 hours.
- **International:** Pay **$3.99 USD** one-time via Polar.sh for instant delivery.

---

**Is my financial data shared with anyone?**<br>
**No.** Once you duplicate the template into your own Notion workspace, your numbers stay private inside your Notion account.

</details>

<a id="license-split"></a>
<details>
<summary><strong>License Split</strong></summary>

- **Storefront Code:** MIT License, Copyright (c) 2026 lilbordyyy. See [LICENSE](LICENSE).
- **Finance HQ Notion Template:** All Rights Reserved / Personal Use Only. Verified buyers may duplicate and use their private copy personally, but may not resell, redistribute, or share the duplicate link.

</details>

---

<div align="center">

**Built by [lilbordyyy](https://github.com/lilbordyyy)** · [Contributing](https://github.com/lilbordyyy/.github/blob/main/CONTRIBUTING.md) · [MIT License (Storefront)](LICENSE) · [Live Storefront](https://lilbordyyy.github.io/Finance-HQ/)

<sub>Built and tested with help from Google Antigravity.</sub>

</div>
