import { expect, type Page } from '@playwright/test';

export class LoginPage {
  constructor(private page: Page) {}

  async login(login: string, firstName: string) {
    await this.page.goto('/prihlaseni');
    await this.page.getByLabel('Uživatelské jméno').fill(login);
    await this.page.getByLabel('Heslo').fill('Barkleys123!');
    await this.page.getByRole('button', { name: 'Přihlásit se' }).click();
    await expect(this.page.getByText(`Dobrý den, ${firstName}`)).toBeVisible();
  }
}
