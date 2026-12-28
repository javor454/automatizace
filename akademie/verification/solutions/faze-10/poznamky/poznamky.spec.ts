import { test, expect, type Page } from '@playwright/test';

async function login(page: Page, login: string, name: string) {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill(login);
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText(`Dobrý den, ${name}`)).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await page.request.post('/api/test/reset');
});

test('přidaná poznámka se zobrazí', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.goto('/klienti/1');
  await page.getByRole('tab', { name: 'Poznámky' }).click();
  await page.getByLabel('Nová poznámka').fill('Volat po 16. hodině.');
  await page.getByRole('button', { name: 'Přidat poznámku' }).click();
  await page.reload();
  await page.getByRole('tab', { name: 'Poznámky' }).click();
  await expect(page.getByRole('list', { name: 'Poznámky' })).toContainText('Volat po 16. hodině.');
});

test('nejnovější poznámka je nahoře', async ({ page }) => {
  await login(page, 'poradce', 'Petra');
  await page.request.post('/api/clients/1/notes', { data: { text: 'Starší' } });
  await page.request.post('/api/clients/1/notes', { data: { text: 'Novější' } });
  await page.goto('/klienti/1');
  await page.getByRole('tab', { name: 'Poznámky' }).click();
  await expect(page.getByRole('list', { name: 'Poznámky' }).getByRole('listitem').first()).toContainText('Novější');
});

test('cizí poznámku nejde smazat', async ({ page }) => {
  await login(page, 'manazer', 'Marie');
  await page.request.post('/api/clients/1/notes', { data: { text: 'Manažerova poznámka' } });
  await page.context().clearCookies();
  await login(page, 'poradce', 'Petra');
  await page.goto('/klienti/1');
  await page.getByRole('tab', { name: 'Poznámky' }).click();
  const cizi = page.getByRole('listitem').filter({ hasText: 'Manažerova poznámka' });
  await expect(cizi).toBeVisible();
  await expect(cizi.getByRole('button', { name: 'Smazat' })).toHaveCount(0);
});
