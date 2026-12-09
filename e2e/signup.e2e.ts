import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { createHtmlReport } from 'axe-html-reporter';

/**
 * End-to-end tests for the sign-up page, run against the real dev server and Mockoon mock API
 * (`npm run e2e` starts both if they are not already running). Each test runs on the `desktop`
 * and `mobile` projects in playwright.config.ts.
 *
 * Form behaviour (validation, focus, normalising) is covered by the component tests. These tests
 * cover what needs the real stack: the HTTP round trip, the mock's error responses, and
 * accessibility scans of the rendered page.
 *
 * The mock picks its response from the email address (see mock-api/signup-api.mockoon.json):
 * - `fail@…`            → 500
 * - `taken@example.com` → 409
 * - anything else       → 200
 */

/** Fills in every field and submits. */
async function signUp(page: Page, email = 'ada@example.com') {
  await page.getByLabel('First name').fill('Ada');
  await page.getByLabel('Last name').fill('Lovelace');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Sign up' }).click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

// --- Journeys ---------------------------------------------------------------------------------

test('signs up and gets a 200 from the mock API', async ({ page }) => {
  const response = page.waitForResponse('**/api/signups');
  await signUp(page, ' Ada@Example.COM ');

  expect((await response).status()).toBe(200);
  expect((await response).request().postDataJSON()).toEqual({
    firstName: 'Ada',
    lastName: 'Lovelace',
    email: 'ada@example.com',
  });
  await expect(page.getByRole('heading', { name: 'Thanks, Ada!' })).toBeFocused();
});

test('a server error keeps the input, and "Try again" succeeds', async ({ page }) => {
  await signUp(page, 'fail@example.com');
  await expect(page.getByRole('alert')).toContainText('Something went wrong');

  await page.getByLabel('Email address').fill('ada@example.com');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Thanks, Ada!' })).toBeVisible();
});

test('an email that is already registered is explained', async ({ page }) => {
  await signUp(page, 'taken@example.com');
  await expect(page.getByRole('alert')).toContainText('That email address is already signed up.');
});

// --- Accessibility ----------------------------------------------------------------------------

/**
 * Scans the page with axe-core against WCAG 2.0, 2.1 and 2.2 level A and AA rules, in each state
 * the user can reach: idle, validation errors, API error and success. Runs in light and dark mode,
 * so each project produces 8 scans.
 *
 * Each scan writes an HTML report to `axe-report/<project>-<scheme>-<state>.html` listing
 * violations, passed rules and items that need a manual check, and attaches it to the Playwright
 * HTML report (`npx playwright show-report`). The test fails if any scan finds a violation.
 *
 * Automated scans find roughly a third of WCAG issues; keyboard and screen reader checks are
 * still needed.
 */
for (const colorScheme of ['light', 'dark'] as const) {
  test(`has no WCAG 2.2 AA violations (${colorScheme})`, async ({ page }, testInfo) => {
    await page.emulateMedia({ colorScheme });

    /** Scans the page, writes an HTML report to axe-report/ and attaches it to the test. */
    const audit = async (state: string) => {
      // Let Material's fade-in transitions finish, or axe measures half-transparent text.
      await page.waitForFunction(() =>
        document.getAnimations().every((animation) => animation.playState !== 'running'),
      );
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze();
      const name = `${testInfo.project.name}-${colorScheme}-${state}`;
      const html = createHtmlReport({
        results,
        options: { projectKey: name, outputDir: 'axe-report', reportFileName: `${name}.html` },
      });
      await testInfo.attach(`axe-${name}`, { body: html, contentType: 'text/html' });
      // Soft, so every state is scanned and reported even if an earlier one fails.
      expect.soft(results.violations, `axe violations: ${state}`).toEqual([]);
    };

    await audit('idle');

    await page.getByRole('button', { name: 'Sign up' }).click();
    await expect(page.getByText('Enter your first name.')).toBeVisible();
    await audit('validation-errors');

    await signUp(page, 'fail@example.com');
    await expect(page.getByRole('alert')).toBeVisible();
    await audit('api-error');

    await page.getByLabel('Email address').fill('ada@example.com');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { name: 'Thanks, Ada!' })).toBeVisible();
    await audit('success');
  });
}
