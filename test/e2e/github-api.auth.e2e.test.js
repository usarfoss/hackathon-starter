const { test, expect } = require('@playwright/test');
const { authFile } = require('../helpers/auth-setup');

test.describe('GitHub API Integration (Authenticated)', () => {
  // Use authentication state for all tests in this file
  test.use({ storageState: authFile });

  test('should show authenticated GitHub API features', async ({ page }) => {
    // Navigate to GitHub API page
    await page.goto('/api/github');
    await page.waitForLoadState('networkidle');

    // Basic page checks
    await expect(page).toHaveTitle(/GitHub API/);
    await expect(page.locator('h2')).toContainText('GitHub API');

    // Verify authenticated state
    const alertWarning = page.locator('.alert.alert-warning');
    await expect(alertWarning).not.toBeVisible();

    // Check for user's repositories section
    const repoSection = page.locator('.card.text-white.bg-primary');
    await expect(repoSection).toBeVisible();
    
    // Verify user-specific content
    const userRepos = page.locator('.list-group-item');
    await expect(userRepos).toHaveCount.greaterThan(0);
    
    // Test repository search functionality
    const searchInput = page.locator('input[name="user"]');
    await searchInput.fill('microsoft');
    await page.click('button:has-text("Search")');
    
    // Wait for search results
    await page.waitForLoadState('networkidle');
    const searchResults = page.locator('.list-group-item');
    await expect(searchResults).toBeVisible();
    await expect(searchResults).toHaveCount.greaterThan(0);
  });

  test('should allow creating a GitHub gist', async ({ page }) => {
    // Navigate to GitHub API page
    await page.goto('/api/github');
    await page.waitForLoadState('networkidle');

    // Look for gist creation form
    const gistForm = page.locator('form').filter({ hasText: 'Create New Gist' });
    await expect(gistForm).toBeVisible();

    // Fill out gist form
    await page.fill('textarea[name="content"]', 'Test gist content from Playwright');
    await page.fill('input[name="description"]', 'Test Gist via API');
    
    // Submit form
    await page.click('button:has-text("Create Gist")');
    
    // Verify success message
    await expect(page.locator('.alert-success')).toBeVisible();
    await expect(page.locator('.alert-success')).toContainText('Gist created successfully');
  });

  test('should display user profile information', async ({ page }) => {
    // Navigate to GitHub API page
    await page.goto('/api/github');
    await page.waitForLoadState('networkidle');

    // Check for profile information section
    const profileSection = page.locator('.card').filter({ hasText: 'Profile Information' });
    await expect(profileSection).toBeVisible();

    // Verify profile data is loaded
    await expect(profileSection.locator('.card-body')).toContainText('Username:');
    await expect(profileSection.locator('.card-body')).toContainText('Followers:');
    await expect(profileSection.locator('.card-body')).toContainText('Following:');
    await expect(profileSection.locator('.card-body')).toContainText('Repositories:');
  });
});