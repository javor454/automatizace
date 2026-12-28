import { type Page } from '@playwright/test';

export class OrderPage {
  constructor(private page: Page) {}

  async startForClient(clientId: number) {
    await this.page.goto(`/objednavky/nova?klient=${clientId}`);
    await this.page.getByRole('button', { name: 'Pokračovat' }).click();
  }

  async chooseSavings(deposit: string) {
    await this.page.getByLabel('Spořicí účet').check();
    await this.page.getByLabel('Počáteční vklad (Kč)').fill(deposit);
  }

  interest() {
    return this.page.getByLabel('Očekávaný roční úrok');
  }

  async saveDraft() {
    await this.page.getByRole('button', { name: 'Uložit jako koncept' }).click();
  }
}
