const { test, expect } = require('@playwright/test');

test.describe('GitHub Sign In Integration', () => {
  test('should display GitHub sign in button on login page', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveTitle(/Login/);
    
    const githubButton = page.locator('a[href="/auth/github"]');
    await expect(githubButton).toBeVisible();
    await expect(githubButton).toContainText(/GitHub/i);
  });

  test('should handle GitHub authentication failure', async ({ page }) => {
    // Test authentication failure scenario
    await page.goto('/auth/github/callback?error=access_denied');
    
    // Should be redirected to /auth/failure which then redirects to /
    await page.waitForURL('/');
    
    // Should show error message
    const errorMessage = page.locator('.alert-danger');
    await expect(errorMessage).toContainText(/Authentication failed/i);
  });

  test('should handle successful GitHub authentication and profile link', async ({ page }) => {
    // Mock successful GitHub auth by setting up a logged-in user session
    await page.goto('/');
    await page.evaluate(() => {
      window.localStorage.setItem('testUserSession', JSON.stringify({
        user: {
          github: '12345',
          tokens: [{ kind: 'github', accessToken: 'mock-token' }]
        }
      }));
    });

    // Visit profile page
    await page.goto('/account/profile');
    
    // GitHub account should be linked
    const githubSection = page.locator('text=/GitHub Account:/');
    await expect(githubSection).toBeVisible();
  });

  test('should allow unlinking GitHub account from profile', async ({ page }) => {
    // Set up logged in session with linked GitHub
    await page.goto('/');
    await page.evaluate(() => {
      window.localStorage.setItem('testUserSession', JSON.stringify({
        user: {
          github: '12345',
          tokens: [{ kind: 'github', accessToken: 'mock-token' }]
        }
      }));
    });

    await page.goto('/account/profile');
    
    // Unlink button should be visible
    const unlinkButton = page.locator('a:has-text("Unlink your GitHub account")');
    await expect(unlinkButton).toBeVisible();
    
    // Click unlink (will redirect to /auth/failure due to test environment)
    await unlinkButton.click();
    
    // Should show confirmation message
    const message = page.locator('.alert-info');
    await expect(message).toContainText(/account has been unlinked/i);
  });
});