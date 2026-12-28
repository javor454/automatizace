import { type Page } from '@playwright/test';

export class ClientsPage {
  constructor(private page: Page) {}

  rows() {
    return this.page.getByTestId('client-row');
  }

  async search(term: string) {
    await this.page.goto('/klienti');
    await this.page.getByLabel('Hledat klienta').fill(term);
    await this.page.getByRole('button', { name: 'Hledat' }).click();
  }
}
