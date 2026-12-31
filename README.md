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

<p><a href="https://lilbordyyy.github.io/Finance-HQ/">Live Storefront (EN)</a> · <a href="https://lilbordyyy.github.io/Finance-HQ/bn/">বাংলা সংস্করণ (BN)</a> · <a href="#faq">FAQ</a> · <a href="#license-split">License Split</a></p>

</div>

Dark-first BDT &amp; bKash personal finance system for Notion Free, built for desktop and mobile. Styled with the **Apple-ish Gridline** design system (frosted-glass 56px header with Light/Dark theme toggle, pill CTAs, hairline screenshot bezels, `1260px` container, `144px` / `112px` section rhythm, and `20px` bento gaps).


## Spec

| Area | Details |
| :--- | :--- |
| **Live Routes** | English: [lilbordyyy.github.io/Finance-HQ/](https://lilbordyyy.github.io/Finance-HQ/) · Bangla: [lilbordyyy.github.io/Finance-HQ/bn/](https://lilbordyyy.github.io/Finance-HQ/bn/) |
| **Notion System** | 7 linked modules, formula-driven KPI cards, strictly 1 native expense chart (Notion Free safe) |
| **Interactive Demo** | `#demo` simulates Quick Add income, expenses, bKash cash-out fees (1.85% Agent / 1.49% ATM &amp; Priyo), and bank transfers |
| **Pricing** | **৳199** one-time via bKash (Bangladesh, manual delivery in 2–6 hours) · **$3.99 USD** one-time via Polar.sh (International, instant delivery) |
| **Build Pipeline** | Shared Node templates + locale JSON generate committed `index.html` and `bn/index.html` |
| **CI Gates** | `verify-site.js`, Playwright, `@axe-core/playwright` (WCAG 2.2 AA), and Lighthouse CI |

## Quick Start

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
