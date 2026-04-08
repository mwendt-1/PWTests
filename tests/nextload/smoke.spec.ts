import { test, expect } from '@playwright/test';
import { HomePage } from '../../pages/HomePage';

test.describe('Nextload.com Smoke Tests', () => {
  test('homepage loads successfully', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();

    await expect(page).toHaveURL(/nextload\.com/);
    await expect(home.heading).toBeVisible();
  });

  test('page has a valid title', async ({ page }) => {
    await page.goto('/');
    const title = await page.title();
    expect(title).toBeTruthy();
    expect(title.length).toBeGreaterThan(0);
  });

  test('page has no broken meta tags', async ({ page }) => {
    await page.goto('/');

    const viewport = page.locator('meta[name="viewport"]');
    await expect(viewport).toHaveCount(1);
  });

  test('navigation links are present', async ({ page }) => {
    const home = new HomePage(page);
    await home.goto();

    const count = await home.navLinks.count();
    expect(count).toBeGreaterThan(0);
  });
});
