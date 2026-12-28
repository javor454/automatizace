import { expect, type Page } from '@playwright/test';

export async function login(page: Page, user: string, name: string) {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill(user);
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText(`Dobrý den, ${name}`)).toBeVisible();
}

export const klient = (over: Record<string, string> = {}) => ({
  firstName: 'Iva', lastName: 'Malá', rc: '925301/1240', email: 'iva.mala@example.cz',
  phone: '+420 777 555 666', street: 'Krátká 5', city: 'Praha', psc: '110 00', ...over,
});

export async function kPodpisu(page: Page) {
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Spořicí účet').check();
  await page.getByLabel('Počáteční vklad (Kč)').fill('5000');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Klient souhlasí s obchodními podmínkami').check();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
}
