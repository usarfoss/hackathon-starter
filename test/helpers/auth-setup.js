const path = require('path');
const { chromium } = require('@playwright/test');

// Storage state path for authenticated session
const authFile = path.join(__dirname, '../fixtures/githubAuth.json');

async function captureAuthentication() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext();
  const page = await context.newPage();

  // Navigate to the login page
  await page.goto('/login');
  
  // Wait for user to complete authentication manually
  // The auth state will be saved after successful login and redirect
  await page.waitForURL('**/account/profile', { timeout: 60000 });
  
  // Save authentication state
  await context.storageState({ path: authFile });
  await browser.close();
}

module.exports = {
  authFile,
  captureAuthentication
};