import { expect, test } from '@playwright/test';

test.describe('Core happy path', () => {
  test('loads the about/landing page when not authenticated', async ({ page }) => {
    await page.goto('/');
    // Unauthenticated users are redirected to /about
    await expect(page).toHaveURL(/about/);
  });

  test('login page is accessible', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL(/login/);
  });

  test('signup page is accessible', async ({ page }) => {
    await page.goto('/signup');
    await expect(page).toHaveURL(/signup/);
  });
});
