import { Page, Locator } from '@playwright/test';
import { BasePage } from './BasePage';

export class HomePage extends BasePage {
  readonly heading: Locator;
  readonly navLinks: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.locator('h1').first();
    this.navLinks = page.locator('nav a');
  }

  async goto() {
    await this.navigate('/');
  }
}
