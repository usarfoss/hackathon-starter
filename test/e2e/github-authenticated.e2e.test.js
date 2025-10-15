const { test, expect } = require('@playwright/test');

// This suite requires a persistent MongoDB and a valid authenticated session cookie.
// Prereqs:
// - Set MONGODB_URI to a persistent DB (Atlas or local mongod).
// - Start the app manually (node app.js) or rely on webServer when E2E_PERSISTENT_DB=1 is set.
// - Obtain HS_SESSION using: node test/helpers/playwright-auth-setup.js
// - Export HS_SESSION before running the test.

test.describe('GitHub API page (authenticated portions)', () => {
  test.beforeEach(async ({ context }) => {
    const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:8080';
    const session = process.env.HS_SESSION;
    if (!session) {
      test.skip(true, 'HS_SESSION env var is required. Run playwright-auth-setup to obtain it.');
    }
    // Inject the session cookie for the target origin
    await context.addCookies([
      {
        name: 'startercookie',
        value: session,
        url: baseUrl,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ]);
  });

  test('shows user profile and repo/activity sections for linked GitHub users', async ({ page }) => {
    await page.goto('/api/github');
    await expect(page.getByText('Your GitHub Profile')).toBeVisible();

    // Check a few stable fields to confirm authenticated data is rendered
    await expect(page.locator('text=Username:')).toBeVisible();
    await expect(page.locator('h5:has-text("My Repositories")')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('h5:has-text("Recent Activity")')).toBeVisible({ timeout: 10000 });
  });
});


