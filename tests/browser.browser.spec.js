'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const repoRoot = path.resolve(__dirname, '..');
const siteRoot = path.join(repoRoot, '_site');
const viewports = [
  { width: 1280, height: 800 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
];
const routes = [
  {
    path: '/',
    language: 'en',
    switchLanguage: 'bn',
    switchName: 'বাংলা',
    target: '/bn/',
    zoomName: 'Zoom screenshot: Finance HQ desktop Notion dashboard',
    closeName: 'Close preview',
  },
  {
    path: '/bn/',
    language: 'bn',
    switchLanguage: 'en',
    switchName: 'EN',
    target: '/',
    zoomName: 'Finance HQ ডেস্কটপ Notion ড্যাশবোর্ড বড় করে দেখুন',
    closeName: 'প্রিভিউ বন্ধ করুন',
  },
];

function listFiles(dir, base = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listFiles(full, base));
    } else {
      results.push(path.relative(base, full).replace(/\\/g, '/'));
    }
  }
  return results.sort();
}

test('staged _site/ and Pages workflow contain only the two static storefront routes', () => {
  const staged = listFiles(siteRoot);
  expect(staged).toEqual([
    'assets/favicon.svg',
    'assets/preview-accounts-chart.png',
    'assets/preview-accounts-chart.webp',
    'assets/preview-desktop.png',
    'assets/preview-desktop.webp',
    'assets/preview-mobile.png',
    'assets/preview-mobile.webp',
    'bn/index.html',
    'demo.js',
    'index.html',
    'lightbox.js',
    'robots.txt',
    'sitemap.xml',
    'styles.css',
  ]);
  expect(staged.some((file) => /^(content|src|scripts|tests)\//.test(file))).toBe(false);
  const pagesWorkflow = fs.readFileSync(
    path.join(repoRoot, '.github', 'workflows', 'pages.yml'),
    'utf8',
  );
  expect(pagesWorkflow).toMatch(/actions\/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce/);
  expect(pagesWorkflow).toMatch(/node-version: *24/);
  expect(pagesWorkflow).toMatch(/run:[ \t]*(?:\|[ \t]*\r?\n[ \t]*)?npm run stage/);
  expect(pagesWorkflow).not.toMatch(/node_modules|package\.json|package-lock\.json|playwright|lighthouse|tests\/|cp -R/);
});

test('server redirects a directory route to its trailing-slash URL', async ({ request }) => {
  const response = await request.get('/bn', { maxRedirects: 0 });
  expect(response.status()).toBe(301);
  expect(response.headers().location).toBe('/bn/');
});

async function observeBrowserErrors(page) {
  const errors = { console: [], page: [] };
  page.on('console', (message) => {
    if (message.type() === 'error') errors.console.push(message.text());
  });
  page.on('pageerror', (error) => errors.page.push(error.message));
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__cspViolations.push(`${event.violatedDirective}: ${event.blockedURI}`);
    });
  });
  return errors;
}

async function expectNoBrowserErrors(page, errors) {
  expect(errors.console, 'console.error messages').toEqual([]);
  expect(errors.page, 'uncaught page errors').toEqual([]);
  const violations = await page.evaluate(() => window.__cspViolations);
  expect(violations, 'runtime CSP violations').toEqual([]);
}

async function expectNoHorizontalOverflow(page) {
  const dimensions = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.innerWidth);
}

for (const viewport of viewports) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    for (const route of routes) {
      test(`${route.language} route renders without errors or overflow`, async ({ page }) => {
        const errors = await observeBrowserErrors(page);
        await page.goto(route.path);
        await expect(page.locator('html')).toHaveAttribute('lang', route.language);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await expect(page.locator('.language-switch')).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await expectNoBrowserErrors(page, errors);
      });

      test(`${route.language} language switcher navigates to the other route`, async ({ page }) => {
        await page.goto(route.path);
        const switcher = page.locator('.language-switch');
        const link = switcher.locator(`a[hreflang="${route.switchLanguage}"]`);
        await expect(link).toBeVisible();
        await expect(link).toHaveText(route.switchName);
        await link.click();
        await expect(page).toHaveURL(new RegExp(`${route.target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
      });

      test(`${route.language} dialog lightbox restores focus`, async ({ page }) => {
        const errors = await observeBrowserErrors(page);
        await page.goto(route.path);
        const trigger = page.getByRole('button', { name: route.zoomName });
        const dialog = page.locator('#lightbox');
        const closeButton = page.getByRole('button', { name: route.closeName });

        await trigger.focus();
        await page.keyboard.press('Enter');
        await expect(dialog).toBeVisible();
        await expect(dialog).toHaveJSProperty('open', true);
        expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(true);
        await expect(closeButton).toBeFocused();
        await expectNoHorizontalOverflow(page);

        await closeButton.click();
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await trigger.click();
        await expect(dialog).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
        await expectNoBrowserErrors(page, errors);
      });

      test(`${route.language} live demo updates sample KPIs`, async ({ page }) => {
        const errors = await observeBrowserErrors(page);
        await page.goto(route.path);
        await expect(page.locator('#demo-cash-in')).toHaveText('৳9,500');
        await page.locator('[data-demo-action="income"]').click();
        await page.locator('#demo-submit').click();
        await expect(page.locator('#demo-cash-in')).toHaveText('৳11,500');
        await expect(page.locator('#demo-status')).toContainText('৳2,000');
        await expectNoBrowserErrors(page, errors);
      });

      test(`${route.language} route has no WCAG 2.2 A/AA axe violations`, async ({ page }) => {
        const errors = await observeBrowserErrors(page);
        await page.goto(route.path);
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
          .analyze();
        expect(results.violations).toEqual([]);
        await expectNoBrowserErrors(page, errors);
      });
    }
  });
}
