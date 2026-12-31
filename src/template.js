'use strict';

const fs = require('node:fs');
const path = require('node:path');
const demo = require('../demo.js');

const REPO_ROOT = path.resolve(__dirname, '..');
const CATEGORY_SELECT_ORDER = ['food', 'transport', 'bills', 'shopping', 'fees', 'other'];
const FEE_PRESET_ORDER = ['0', '1.85', '1.49'];
const REQUIRED_LABEL_KEYS = [
  'goal', 'progress', 'chartDescription', 'chartEmpty', 'emptyActivity',
  'statusReady', 'statusReset', 'statusLogged', 'feePreview', 'fromAccount',
  'titleIncome', 'titleExpense', 'titleTransfer', 'submitIncome', 'submitExpense',
  'submitTransfer', 'errorAmount', 'errorAmountMax', 'errorAccount',
  'errorTransferAccounts', 'errorTransferSame', 'errorFunds', 'activityIncome',
  'activityExpense', 'activityTransfer', 'feeNote', 'transferFee',
];

function escapeHtml(value) {
  return String(value).replace(/[&<>"]/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
  })[character]);
}

function readJson(root, file) {
  return JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
}

function formatLabel(template, values) {
  return Object.entries(values).reduce(
    (result, [name, value]) => result.split(`{${name}}`).join(String(value)),
    template,
  );
}

function renderRichText(spans, site) {
  if (!Array.isArray(spans)) throw new TypeError('Rich text must be an array of spans.');
  return spans.map((span) => {
    if (!span || typeof span.text !== 'string') {
      throw new TypeError('Rich text span must include text.');
    }
    const text = escapeHtml(span.text);
    if (span.type === 'text') return text;
    if (span.type === 'strong') return `<strong>${text}</strong>`;
    if (span.type === 'code') return `<code>${text}</code>`;
    if (span.type === 'anchor') {
      if (typeof span.href !== 'string' || !span.href.startsWith('#')) {
        throw new TypeError('Anchor rich text span must use a local #fragment href.');
      }
      return `<a class="text-link" href="${escapeHtml(span.href)}">${text}</a>`;
    }
    if (span.type === 'supportLink') {
      if (!site || !site.supportUrl) throw new Error('Missing shared supportUrl.');
      return `<a class="text-link" href="${escapeHtml(site.supportUrl)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    }
    throw new TypeError(`Unsupported rich text span type: ${span.type}`);
  }).join('');
}

function renderLanguageSwitch(locale) {
  const active = locale.language;
  const english = active === 'en'
    ? '<span aria-current="page" lang="en">EN</span>'
    : '<a href="../" lang="en" hreflang="en">EN</a>';
  const bangla = active === 'bn'
    ? '<span aria-current="page" lang="bn">বাংলা</span>'
    : '<a href="bn/" lang="bn" hreflang="bn">বাংলা</a>';
  return [
    `<nav class="language-switch" aria-label="${escapeHtml(locale.nav.languageAriaLabel)}">`,
    `          ${english}`,
    '          <span aria-hidden="true">|</span>',
    `          ${bangla}`,
    '        </nav>',
  ].join('\n');
}

function renderDemoLabels(labels) {
  const keys = Object.keys(labels || {}).sort();
  const expected = [...REQUIRED_LABEL_KEYS].sort();
  if (JSON.stringify(keys) !== JSON.stringify(expected)) {
    throw new Error(`Expected ${REQUIRED_LABEL_KEYS.length} demo labels.`);
  }
  return REQUIRED_LABEL_KEYS.map((key) => {
    const attr = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    return `\n          data-label-${attr}="${escapeHtml(labels[key])}"`;
  }).join('');
}

function renderSelectOptions(order, map, selectedKey = null) {
  return order.map((key) => {
    const label = map[key];
    if (!label) throw new Error(`Missing select option label: ${key}`);
    const selected = key === selectedKey ? ' selected' : '';
    return `                  <option value="${escapeHtml(key)}"${selected}>${escapeHtml(label)}</option>`;
  }).join('\n');
}

function renderAccountCards(locale, state) {
  return demo.ACCOUNT_ORDER.map((key) => {
    const name = locale.demo.accounts[key];
    if (!name) throw new Error(`Missing localized account name: ${key}`);
    const balance = state.accounts[key];
    const goal = state.goals[key];
    const percent = demo.calculateGoalPercent(balance, goal);
    const goalLabel = formatLabel(locale.demo.labels.goal, { amount: demo.formatBdt(goal) });
    const progressLabel = formatLabel(locale.demo.labels.progress, { account: name });
    return [
      '                <article class="demo-account-card">',
      '                  <div class="demo-account-head">',
      `                    <strong>${escapeHtml(name)}</strong>`,
      `                    <span class="demo-account-goal">${escapeHtml(goalLabel)}</span>`,
      '                  </div>',
      '                  <div class="demo-account-meta">',
      `                    <span class="demo-account-balance">${escapeHtml(demo.formatBdt(balance))}</span>`,
      `                    <span class="demo-account-pct">${percent}%</span>`,
      '                  </div>',
      `                  <progress class="demo-progress" max="100" value="${percent}" aria-label="${escapeHtml(progressLabel)}"></progress>`,
      '                </article>',
    ].join('\n');
  }).join('\n');
}

function renderDonut(locale, state) {
  const donut = demo.computeDonutSlices(state.expenses);
  const activeSlices = donut.slices.filter((slice) => slice.value > 0);
  const itemsText = activeSlices
    .map((slice) => `${locale.demo.categories[slice.key]} ${demo.formatBdt(slice.value)}`)
    .join(', ');
  const chartDesc = activeSlices.length > 0
    ? formatLabel(locale.demo.labels.chartDescription, { items: itemsText })
    : locale.demo.labels.chartEmpty;
  const circles = donut.slices.map((slice) => (
    `                  <circle id="demo-slice-${slice.key}" class="demo-slice demo-slice-${slice.key}" cx="110" cy="110" r="78" fill="none" stroke-width="24" stroke-dasharray="${slice.dasharray}" stroke-dashoffset="${slice.dashoffset}"></circle>`
  )).join('\n');
  const legendItems = activeSlices.map((slice) => {
    const label = `${locale.demo.categories[slice.key]} · ${demo.formatBdt(slice.value)} (${slice.percent}%)`;
    return `                <li><span class="demo-legend-dot" aria-hidden="true" data-category="${slice.key}"></span><span>${escapeHtml(label)}</span></li>`;
  }).join('\n');
  return {
    total: demo.formatBdt(donut.total),
    chartDesc,
    circles,
    legendItems,
  };
}

function renderHead(site, locale, route) {
  const canonical = `${site.baseUrl}${route.path}`;
  const desktop = site.previews.desktop;
  const imageUrl = new URL(desktop.png, site.baseUrl).href;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    inLanguage: locale.language,
    name: site.brand.name,
    description: locale.seo.description,
    image: imageUrl,
    brand: {
      '@type': 'Brand',
      name: site.brand.publisher,
    },
    offers: site.offers.map((offer) => ({
      '@type': 'Offer',
      priceCurrency: offer.priceCurrency,
      price: offer.price,
      availability: offer.availability,
      url: offer.url,
    })),
  };
  const structuredText = JSON.stringify(structuredData, null, 2)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
  const alternates = [
    ...site.routes.map((item) => `  <link rel="alternate" hreflang="${item.language}" href="${escapeHtml(site.baseUrl + item.path)}">`),
    `  <link rel="alternate" hreflang="x-default" href="${escapeHtml(site.baseUrl)}">`,
  ].join('\n');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(locale.language)}" data-theme="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="Content-Security-Policy" content="${escapeHtml(site.contentSecurityPolicy)}">
  <meta name="color-scheme" content="dark light">
  <meta name="theme-color" content="${escapeHtml(site.themeColor)}">
  <title>${escapeHtml(locale.seo.title)}</title>
  <meta name="description" content="${escapeHtml(locale.seo.description)}">

  <meta property="og:title" content="${escapeHtml(locale.seo.ogTitle)}">
  <meta property="og:description" content="${escapeHtml(locale.seo.ogDescription)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="${escapeHtml(route.locale)}">
  <meta property="og:locale:alternate" content="${escapeHtml(route.alternateLocale)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:image" content="${escapeHtml(imageUrl)}">
  <meta property="og:image:width" content="${desktop.width}">
  <meta property="og:image:height" content="${desktop.height}">
  <meta property="og:image:alt" content="${escapeHtml(locale.seo.ogImageAlt)}">

  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(locale.seo.twitterTitle)}">
  <meta name="twitter:description" content="${escapeHtml(locale.seo.twitterDescription)}">
  <meta name="twitter:image" content="${escapeHtml(imageUrl)}">

  <link rel="icon" type="image/svg+xml" href="${route.prefix}assets/favicon.svg">
  <link rel="canonical" href="${escapeHtml(canonical)}">
${alternates}
  <script type="application/ld+json">
${structuredText}
  </script>

  <link rel="preload" as="image" href="${route.prefix}${escapeHtml(desktop.webp)}" type="image/webp" fetchpriority="high">
  <link rel="stylesheet" href="${route.prefix}styles.css">
</head>`;
}

function renderFeatureGroups(locale) {
  return locale.features.groups.map((group) => {
    const items = group.items
      .map((item) => `              <li>${escapeHtml(item)}</li>`)
      .join('\n');
    return `          <div class="feature-group-card">
            <div class="group-header">
              <span class="group-tag ${escapeHtml(group.tagClass)}">${escapeHtml(group.tag)}</span>
              <h3>${escapeHtml(group.heading)}</h3>
            </div>
            <ul class="feature-list">
${items}
            </ul>
          </div>`;
  }).join('\n\n');
}

function renderHighlights(locale) {
  return locale.features.highlights.map((card) => `          <div class="info-card">
            <h3>${escapeHtml(card.heading)}</h3>
            <p>${escapeHtml(card.text)}</p>
          </div>`).join('\n');
}

function renderPricingCards(site, locale) {
  const offerById = Object.fromEntries(site.offers.map((offer) => [offer.id, offer]));
  return locale.pricing.cards.map((card) => {
    const offer = offerById[card.offerId];
    if (!offer) throw new Error(`Unknown pricing offerId: ${card.offerId}`);
    const featured = card.featured ? ' featured' : '';
    const currencySuffix = card.priceCurrencySuffix
      ? ` <span class="price-currency">${escapeHtml(card.priceCurrencySuffix)}</span>`
      : '';
    const items = card.items
      .map((item) => `              <li>${escapeHtml(item)}</li>`)
      .join('\n');
    return `          <div class="price-card${featured}">
            <div class="price-head">
              <span class="group-tag ${escapeHtml(card.tagClass)}">${escapeHtml(card.tag)}</span>
              <h3>${escapeHtml(site.brand.name)}</h3>
              <div class="price">${escapeHtml(card.priceDisplay)}${currencySuffix}</div>
              <p class="price-desc">${escapeHtml(card.description)}</p>
            </div>
            <ul class="feature-list">
${items}
            </ul>
            <a class="btn ${escapeHtml(card.ctaClass)} btn-block" href="${escapeHtml(offer.url)}" target="_blank" rel="noopener noreferrer">
              ${escapeHtml(card.cta)}
            </a>
          </div>`;
  }).join('\n\n');
}

function renderSteps(site, locale) {
  return locale.pricing.steps.map((step) => `          <div class="info-card step-card">
            <span class="step-num" aria-hidden="true">${escapeHtml(step.num)}</span>
            <div>
              <h3>${escapeHtml(step.heading)}</h3>
              <p>${renderRichText(step.body, site)}</p>
            </div>
          </div>`).join('\n');
}

function renderFaq(site, locale) {
  return locale.faq.items.map((item) => `        <details>
          <summary>${escapeHtml(item.question)}</summary>
          <p>${renderRichText(item.answer, site)}</p>
        </details>`).join('\n');
}

function renderPage(root, language, site, state) {
  const route = site.routes.find((item) => item.language === language);
  if (!route) throw new RangeError(`Unsupported language: ${language}`);
  const locale = readJson(root, `content/${language}.json`);
  const offerById = Object.fromEntries(site.offers.map((offer) => [offer.id, offer]));
  const primaryOffer = offerById.bkash || site.offers[0];
  const { desktop, mobile, accountsChart, feeds } = site.previews;
  const kpis = demo.calculateKpis(state);
  const donut = renderDonut(locale, state);
  const head = renderHead(site, locale, route);

  const body = `<body>
  <a class="skip-link" href="#main">${escapeHtml(locale.skipLink)}</a>

  <header class="nav">
    <div class="container nav-inner">
      <a class="brand" href="#top" aria-label="${escapeHtml(locale.nav.brandAriaLabel)}">
        <span class="brand-mark" aria-hidden="true">${escapeHtml(site.brand.mark)}</span>
        <span>${escapeHtml(site.brand.name)}</span>
      </a>
      <nav class="nav-links" aria-label="${escapeHtml(locale.nav.primaryAriaLabel)}">
        <a href="#features">${escapeHtml(locale.nav.links.features)}</a>
        <a href="#demo">${escapeHtml(locale.nav.links.demo)}</a>
        <a href="#buy">${escapeHtml(locale.nav.links.buy)}</a>
        <a href="#faq">${escapeHtml(locale.nav.links.faq)}</a>
      </nav>
      <div class="nav-actions">
        ${renderLanguageSwitch(locale)}
        <button type="button" id="theme-toggle" class="theme-toggle" aria-label="${escapeHtml(locale.nav.themeAriaLabel)}" aria-pressed="false" data-label-light="${escapeHtml(locale.nav.themeLight)}" data-label-dark="${escapeHtml(locale.nav.themeDark)}">${escapeHtml(locale.nav.themeLight)}</button>
        <a class="btn btn-sm btn-primary nav-cta" href="#buy">${escapeHtml(locale.nav.cta)}</a>
      </div>
    </div>
  </header>

  <main id="main">
    <section id="top" class="hero">
      <div class="container hero-inner">
        <p class="eyebrow">${escapeHtml(locale.hero.eyebrow)}</p>
        <h1>${escapeHtml(locale.hero.heading)}</h1>
        <p class="subtitle">${escapeHtml(locale.hero.subtitle)}</p>
        <div class="cta-row">
          <a class="btn btn-primary" href="${escapeHtml(primaryOffer.url)}" target="_blank" rel="noopener noreferrer">
            ${escapeHtml(locale.hero.primaryCta)}
          </a>
          <a class="btn btn-secondary" href="#features">${escapeHtml(locale.hero.secondaryCta)}</a>
        </div>
        <p class="micro-note">${renderRichText(locale.hero.microNote, site)}</p>

        <div class="preview-stage" aria-label="${escapeHtml(locale.hero.previewsAriaLabel)}">
          <div class="preview-shell preview-desktop">
            <div class="preview-bar">
              <span class="preview-title">${escapeHtml(locale.hero.desktopTitle)}</span>
              <span class="preview-hint" aria-hidden="true">&#8599;</span>
            </div>
            <button type="button" class="preview-trigger" data-zoom aria-label="${escapeHtml(locale.hero.desktopZoomAriaLabel)}">
              <picture>
                <source srcset="${route.prefix}${escapeHtml(desktop.webp)}" type="image/webp">
                <img class="preview-img" src="${route.prefix}${escapeHtml(desktop.png)}" width="${desktop.width}" height="${desktop.height}" loading="eager" fetchpriority="high" decoding="async" alt="${escapeHtml(locale.hero.desktopAlt)}">
              </picture>
            </button>
          </div>

          <div class="preview-shell preview-mobile">
            <div class="preview-bar mobile-bar">
              <span class="preview-title">${escapeHtml(locale.hero.mobileTitle)}</span>
              <span class="preview-hint" aria-hidden="true">&#8599;</span>
            </div>
            <button type="button" class="preview-trigger" data-zoom aria-label="${escapeHtml(locale.hero.mobileZoomAriaLabel)}">
              <picture>
                <source srcset="${route.prefix}${escapeHtml(mobile.webp)}" type="image/webp">
                <img class="preview-img" src="${route.prefix}${escapeHtml(mobile.png)}" width="${mobile.width}" height="${mobile.height}" loading="lazy" decoding="async" alt="${escapeHtml(locale.hero.mobileAlt)}">
              </picture>
            </button>
          </div>
        </div>
        <p class="preview-note">${escapeHtml(locale.hero.previewNote)}</p>

        <div class="showcase-bento">
          <div class="showcase-card" aria-label="${escapeHtml(locale.hero.showcaseAriaLabel)}">
            <div class="preview-shell">
              <div class="preview-bar">
                <span class="preview-title">${escapeHtml(locale.hero.showcaseTitle)}</span>
                <span class="preview-hint" aria-hidden="true">&#8599;</span>
              </div>
              <button type="button" class="preview-trigger" data-zoom aria-label="${escapeHtml(locale.hero.showcaseZoomAriaLabel)}">
                <picture>
                  <source srcset="${route.prefix}${escapeHtml(accountsChart.webp)}" type="image/webp">
                  <img class="preview-img" src="${route.prefix}${escapeHtml(accountsChart.png)}" width="${accountsChart.width}" height="${accountsChart.height}" loading="lazy" decoding="async" alt="${escapeHtml(locale.hero.showcaseAlt)}">
                </picture>
              </button>
            </div>
          </div>

          <div class="showcase-card" aria-label="${escapeHtml(locale.hero.feedsAriaLabel)}">
            <div class="preview-shell">
              <div class="preview-bar">
                <span class="preview-title">${escapeHtml(locale.hero.feedsTitle)}</span>
                <span class="preview-hint" aria-hidden="true">&#8599;</span>
              </div>
              <button type="button" class="preview-trigger" data-zoom aria-label="${escapeHtml(locale.hero.feedsZoomAriaLabel)}">
                <picture>
                  <source srcset="${route.prefix}${escapeHtml(feeds.webp)}" type="image/webp">
                  <img class="preview-img" src="${route.prefix}${escapeHtml(feeds.png)}" width="${feeds.width}" height="${feeds.height}" loading="lazy" decoding="async" alt="${escapeHtml(locale.hero.feedsAlt)}">
                </picture>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="features" class="section">
      <div class="container">
        <h2>${escapeHtml(locale.features.heading)}</h2>
        <p class="section-sub">${escapeHtml(locale.features.subheading)}</p>

        <div class="feature-groups">
${renderFeatureGroups(locale)}
        </div>

        <div class="card-grid-3 highlights-grid">
${renderHighlights(locale)}
        </div>
      </div>
    </section>

    <section id="demo" class="section demo-section">
      <div class="container">
        <h2>${escapeHtml(locale.demo.heading)}</h2>
        <p class="section-sub">${escapeHtml(locale.demo.subheading)}</p>

        <noscript>
          <p class="demo-noscript">${escapeHtml(locale.demo.noscript)}</p>
        </noscript>

        <div id="demo-app" class="demo-app" aria-label="${escapeHtml(locale.demo.appAriaLabel)}"${renderDemoLabels(locale.demo.labels)}>
          <div class="demo-toolbar">
            <div class="quick-actions" role="group" aria-label="${escapeHtml(locale.demo.quickActionsAriaLabel)}">
              <button type="button" class="btn demo-action" data-demo-action="income" aria-pressed="false">${escapeHtml(locale.demo.actions.income)}</button>
              <button type="button" class="btn demo-action" data-demo-action="expense" aria-pressed="false">${escapeHtml(locale.demo.actions.expense)}</button>
              <button type="button" class="btn demo-action" data-demo-action="transfer" aria-pressed="false">${escapeHtml(locale.demo.actions.transfer)}</button>
            </div>
            <button type="button" id="demo-reset" class="btn btn-secondary">${escapeHtml(locale.demo.reset)}</button>
          </div>

          <div id="demo-editor" class="demo-editor" role="region" aria-labelledby="demo-editor-title" hidden>
            <h3 id="demo-editor-title">${escapeHtml(locale.demo.labels.titleIncome)}</h3>
            <div class="demo-fields">
              <div class="demo-field">
                <label for="demo-amount">${escapeHtml(locale.demo.editor.amountLabel)}</label>
                <input id="demo-amount" type="number" min="1" max="10000000" step="any" value="2000" inputmode="decimal">
              </div>
              <div id="demo-account-field" class="demo-field">
                <label id="demo-account-label" for="demo-account">${escapeHtml(locale.demo.editor.accountLabel)}</label>
                <select id="demo-account">
${renderSelectOptions(demo.ACCOUNT_ORDER, locale.demo.accounts)}
                </select>
              </div>
              <div id="demo-destination-field" class="demo-field" hidden>
                <label for="demo-destination">${escapeHtml(locale.demo.editor.destinationLabel)}</label>
                <select id="demo-destination">
${renderSelectOptions(demo.ACCOUNT_ORDER, locale.demo.accounts, 'wallet')}
                </select>
              </div>
              <div id="demo-category-field" class="demo-field" hidden>
                <label for="demo-category">${escapeHtml(locale.demo.editor.categoryLabel)}</label>
                <select id="demo-category">
${renderSelectOptions(CATEGORY_SELECT_ORDER, locale.demo.categories)}
                </select>
              </div>
              <div id="demo-fee-field" class="demo-field" hidden>
                <label for="demo-fee">${escapeHtml(locale.demo.editor.feeLabel)}</label>
                <select id="demo-fee">
${renderSelectOptions(FEE_PRESET_ORDER, locale.demo.editor.fees)}
                </select>
              </div>
            </div>
            <p id="demo-fee-preview" class="demo-fee-preview" hidden></p>
            <div class="demo-editor-actions">
              <button type="button" id="demo-submit" class="btn btn-primary">${escapeHtml(locale.demo.labels.submitIncome)}</button>
              <button type="button" id="demo-cancel" class="btn btn-secondary">${escapeHtml(locale.demo.editor.cancel)}</button>
            </div>
          </div>

          <div class="demo-kpis" aria-label="${escapeHtml(locale.demo.kpisAriaLabel)}">
            <article class="demo-kpi demo-kpi-balance">
              <span class="demo-kpi-eyebrow">${escapeHtml(locale.demo.kpis.balance.eyebrow)}</span>
              <span class="demo-kpi-title">${escapeHtml(locale.demo.kpis.balance.title)}</span>
              <strong id="demo-net-worth">${escapeHtml(demo.formatBdt(kpis.netWorth))}</strong>
              <span class="demo-kpi-note">${escapeHtml(locale.demo.kpis.balance.note)}</span>
            </article>
            <article class="demo-kpi demo-kpi-income">
              <span class="demo-kpi-eyebrow">${escapeHtml(locale.demo.kpis.income.eyebrow)}</span>
              <span class="demo-kpi-title">${escapeHtml(locale.demo.kpis.income.title)}</span>
              <strong id="demo-cash-in">${escapeHtml(demo.formatBdt(kpis.cashIn))}</strong>
              <span class="demo-kpi-note">${escapeHtml(locale.demo.kpis.income.note)}</span>
            </article>
            <article class="demo-kpi demo-kpi-expense">
              <span class="demo-kpi-eyebrow">${escapeHtml(locale.demo.kpis.expense.eyebrow)}</span>
              <span class="demo-kpi-title">${escapeHtml(locale.demo.kpis.expense.title)}</span>
              <strong id="demo-cash-out">${escapeHtml(demo.formatBdt(kpis.cashOut))}</strong>
              <span class="demo-kpi-note">${escapeHtml(locale.demo.kpis.expense.note)}</span>
            </article>
          </div>

          <div class="demo-dashboard-grid">
            <article class="demo-panel demo-accounts">
              <h3>${escapeHtml(locale.demo.accountsHeading)}</h3>
              <div id="demo-account-cards" class="demo-account-cards">
${renderAccountCards(locale, state)}
              </div>
            </article>

            <article class="demo-panel demo-chart-panel">
              <h3>${escapeHtml(locale.demo.chartHeading)}</h3>
              <div class="demo-chart-wrap">
                <svg id="demo-donut" class="demo-donut" viewBox="0 0 220 220" role="img" aria-labelledby="demo-chart-title demo-chart-desc">
                  <title id="demo-chart-title">${escapeHtml(locale.demo.chartHeading)}</title>
                  <desc id="demo-chart-desc">${escapeHtml(donut.chartDesc)}</desc>
                  <circle class="demo-donut-track" cx="110" cy="110" r="78" fill="none" stroke-width="24"></circle>
${donut.circles}
                </svg>
                <div class="demo-chart-total">
                  <strong id="demo-chart-total">${escapeHtml(donut.total)}</strong>
                  <span>${escapeHtml(locale.demo.chartTotalLabel)}</span>
                </div>
              </div>
              <ul id="demo-chart-legend" class="demo-chart-legend" aria-label="${escapeHtml(locale.demo.chartLegendAriaLabel)}">
${donut.legendItems}
              </ul>
            </article>
          </div>

          <div class="demo-footer-row">
            <ul id="demo-activity-list" class="demo-activity-list" aria-label="${escapeHtml(locale.demo.activityAriaLabel)}">
              <li class="demo-activity-empty">${escapeHtml(locale.demo.labels.emptyActivity)}</li>
            </ul>
            <p id="demo-status" class="demo-status" role="status" aria-live="polite">${escapeHtml(locale.demo.labels.statusReady)}</p>
          </div>
        </div>
      </div>
    </section>

    <section id="buy" class="section">
      <div class="container">
        <h2>${escapeHtml(locale.pricing.heading)}</h2>
        <p class="section-sub">${escapeHtml(locale.pricing.subheading)}</p>

        <div class="pricing-grid-2">
${renderPricingCards(site, locale)}
        </div>

        <div class="card-grid-3 steps-grid">
${renderSteps(site, locale)}
        </div>
      </div>
    </section>

    <section id="faq" class="section">
      <div class="container faq-wrap">
        <h2>${escapeHtml(locale.faq.heading)}</h2>
${renderFaq(site, locale)}
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="container footer-inner">
      <div class="footer-left">
        <span>&copy; ${site.brand.copyrightYear} ${escapeHtml(site.brand.publisher)}</span>
        <span class="footer-sep" aria-hidden="true">&middot;</span>
        <a class="text-link" href="${escapeHtml(site.supportUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(locale.footer.supportLinkText)}</a>
      </div>
      <div class="footer-right">
        ${escapeHtml(locale.footer.licenseNote)}
      </div>
    </div>
  </footer>

  <dialog id="lightbox" class="lightbox" aria-labelledby="lightbox-cap">
    <div class="lightbox-inner">
      <div class="lightbox-header">
        <p id="lightbox-cap" class="lightbox-cap"></p>
        <button type="button" class="lightbox-close" aria-label="${escapeHtml(locale.lightbox.closeAriaLabel)}">&times;</button>
      </div>
      <img id="lightbox-img" alt="">
    </div>
  </dialog>
  <script src="${route.prefix}theme.js" defer></script>
  <script src="${route.prefix}lightbox.js" defer></script>
  <script src="${route.prefix}demo.js" defer></script>
</body>
</html>
`;

  return `${head}\n${body}`.replace(/\r\n?/g, '\n');
}

function renderAllPages({ root = REPO_ROOT } = {}) {
  const site = readJson(root, 'content/site.json');
  const state = demo.createInitialState();
  return site.routes.map((route) => ({
    path: route.file,
    content: renderPage(root, route.language, site, state),
  }));
}

module.exports = {
  REQUIRED_LABEL_KEYS,
  escapeHtml,
  renderAllPages,
  renderPage,
  renderRichText,
};
