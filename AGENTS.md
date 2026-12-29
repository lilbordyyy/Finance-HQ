# AGENTS.md

Instructions for automated coding agents working in this repo.

## Rules
- Keep the deployed site in `_site/` pure static HTML, CSS, and minimal vanilla JS (`index.html`, `bn/index.html`, `styles.css`, `lightbox.js`, `demo.js`). Do not add runtime JS frameworks, bundlers, or build steps; dev-only CI dependencies (`package.json` for Playwright, axe-core, and Lighthouse CI) are strictly for automated verification and must never be staged into `_site/`.
- Keep all copy in short, plain English sentences with no marketing buzzwords, except the dedicated Bangla storefront at `bn/index.html`, which uses short, natural Bangla.
- Never commit bKash phone numbers, personal names, real emails, private Notion Full template links, or local machine paths.
- Keep the responsive dark-mode layout clean on both mobile and desktop viewports.

## Day Shift Mode
- **Scope:** This repository only; never read, search, or edit external vaults (`Antigravity-Brain`, `Personal`, `Study`) or unrelated repositories.
- **No Copilot Delegation (`no copilot`):** Execute all auditing, coding, debugging, and testing directly inside Antigravity. Never invoke `copilot.cmd` or assign `@copilot`.
- **Scout Mode (`/day-scout`):** Read-only audit plus prior-art check (`gh search repos` and `search_web`). Open at most 3 issues per repo using the Issue Polish Standard (capitalized prefix, max 2 labels: `<type>` + `proposal`, short `**Problem:**` / `**Goal:**` / `**Done when:**` / `**Scope/Constraints:**` body). Zero code edits and zero PRs.
- **Builder Mode (`/day-build`):** Execute up to 3 open `day-shift` issues in sequence per run. Use 1 short-lived branch and 1 Draft PR (`Closes #N`) per issue, run all local tests, linters, and Privacy Gate checks, allow at most 2 fix retries per issue, include exact `**Verification:**` output in the PR body, and never merge or push directly to `main`.
