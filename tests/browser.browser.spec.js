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

test('staged _site/ and Pages workflow include only static storefront files', () => {
  const staged = listFiles(siteRoot);
  expect(staged).toEqual([
    'assets/favicon.svg',
    'assets/preview-accounts-chart.png',
    'assets/preview-accounts-chart.webp',
    'assets/preview-desktop.png',
    'assets/preview-desktop.webp',
    'assets/preview-mobile.png',
    'assets/preview-mobile.webp',
    'demo.js',
    'index.html',
    'lightbox.js',
    'robots.txt',
    'sitemap.xml',
    'styles.css',
  ]);
  const pagesWorkflow = fs.readFileSync(
    path.join(repoRoot, '.github', 'workflows', 'pages.yml'),
    'utf8'
  );
  expect(pagesWorkflow).not.toMatch(/node_modules|package\.json|package-lock\.json|playwright|lighthouse|tests\//);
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

    test('renders without browser errors or horizontal overflow', async ({ page }) => {
      const errors = await observeBrowserErrors(page);
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

      await expectNoHorizontalOverflow(page);
      await expectNoBrowserErrors(page, errors);
    });

    test('uses the native dialog lightbox and restores focus', async ({ page }) => {
      const errors = await observeBrowserErrors(page);
      await page.goto('/');

      const trigger = page.getByRole('button', {
        name: 'Zoom screenshot: Finance HQ desktop Notion dashboard',
      });
      const dialog = page.locator('#lightbox');
      const closeButton = page.getByRole('button', { name: 'Close preview' });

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

    test('has no WCAG 2.2 A/AA axe violations', async ({ page }) => {
      const errors = await observeBrowserErrors(page);
      await page.goto('/');
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag22aa'])
        .analyze();

      expect(results.violations).toEqual([]);
      await expectNoBrowserErrors(page, errors);
    });
  });
}
