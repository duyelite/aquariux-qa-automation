import { expect, type Page } from '@playwright/test';
import { demoConfig } from '../config';

export class LoginPage {
  constructor(private readonly page: Page) {}

  async open(): Promise<void> {
    await this.page.goto('/web/login');
    await expect(this.page.getByPlaceholder('Enter your account ID')).toBeVisible();
  }

  async signIn(): Promise<void> {
    await this.page.getByPlaceholder('Enter your account ID').fill(demoConfig.accountId);
    await this.page.getByPlaceholder('Enter your password').fill(demoConfig.password);
    await this.page.getByRole('button', { name: 'Log In' }).click();
    await this.page.waitForURL(/\/web\/trade(?:\/|$)/);
  }
}
