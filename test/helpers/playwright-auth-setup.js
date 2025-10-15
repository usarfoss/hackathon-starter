#!/usr/bin/env node
/*
 * Launches a headed Playwright browser, lets you authenticate with GitHub,
 * and prints the session cookie so you can export it as an env var for E2E tests.
 *
 * Prereqs:
 * - The app must be running against a persistent MongoDB (not memory server), e.g.:
 *   - $env:MONGODB_URI="mongodb+srv://..."; node app.js   (PowerShell)
 *   - export MONGODB_URI="mongodb+srv://..."; node app.js (bash)
 * - OAuth GitHub app keys configured and working in the app.
 */

const { chromium } = require('playwright');

async function main() {
  const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:8080';
  const sessionCookieName = 'startercookie';

  console.log('[auth-setup] Using BASE_URL =', baseUrl);
  console.log('[auth-setup] A browser will open. Complete GitHub sign-in/authorization.');
  console.log('[auth-setup] When you land on /api/github and see Your GitHub Profile, this tool will capture your session.');

  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    // Start at the GitHub example page, trigger auth if needed
    await page.goto(`${baseUrl}/api/github`, { waitUntil: 'domcontentloaded' });

    // If not logged in or not linked, click the link to begin GitHub auth
    if (await page.locator('text=Please log in').first().isVisible().catch(() => false)) {
      await page.goto(`${baseUrl}/login`);
    }

    // If we need to link GitHub, follow the link
    if (await page.locator('a[href="/auth/github"]').first().isVisible().catch(() => false)) {
      await page.click('a[href="/auth/github"]');
      // Complete the GitHub OAuth flow manually in the opened windows/tabs
      // Wait until we are back on the GitHub API page with profile info
    }

    // Poll until profile is visible or timeout
    await page.waitForURL(/\/api\/github/, { timeout: 180000 });
    await page.waitForSelector('text=Your GitHub Profile', { timeout: 180000 });

    const cookies = await context.cookies();
    const session = cookies.find((c) => c.name === sessionCookieName);
    if (!session) {
      throw new Error(`Could not find session cookie "${sessionCookieName}". Are you logged in?`);
    }

    const cookieValue = session.value;
    console.log('\n[auth-setup] Success! Captured session cookie.');
    console.log('[auth-setup] Set the following environment variable in your shell before running the test:');
    console.log('\n# PowerShell (Windows)');
    console.log(`$env:HS_SESSION='${cookieValue}'`);
    console.log('\n# bash/zsh');
    console.log(`export HS_SESSION='${cookieValue}'`);
    console.log('\nThen run (ensure persistent MongoDB):');
    console.log('E2E_PERSISTENT_DB=1 npx playwright test --config=test/playwright.config.js test/e2e/github-authenticated.e2e.test.js');
  } finally {
    // Keep the browser open briefly so users can confirm state, then close
    setTimeout(async () => {
      try { await browser.close(); } catch (e) {}
    }, 2000);
  }
}

main().catch((err) => {
  console.error('[auth-setup] Error:', err);
  process.exit(1);
});


