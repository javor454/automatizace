import { test, expect } from '@playwright/test';

test('od klienta po schválenou kartu', async ({ page, browser }) => {
  await page.request.post('/api/test/reset');
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  const res = await page.request.post('/api/clients', {
    data: {
      firstName: 'Iva', lastName: 'Malá', rc: '925301/1240', email: 'iva.mala@example.cz',
      phone: '+420 777 555 666', street: 'Krátká 5', city: 'Praha', psc: '110 00',
    },
  });
  const { client } = await res.json();
  await page.goto(`/objednavky/nova?klient=${client.id}`);
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Kreditní karta').check();
  await page.getByLabel('Úvěrový limit (Kč)').fill('100000');
  await page.getByLabel('Čistý měsíční příjem (Kč)').fill('50000');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Klient souhlasí s obchodními podmínkami').check();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  const tablet = page.frameLocator('iframe[title="Podpisový tablet"]');
  await tablet.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(tablet.getByLabel('Plocha pro podpis')).toBeVisible();
  const box = (await tablet.getByLabel('Plocha pro podpis').boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 100);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + 30 + i * 15, box.y + 100 - (i % 2) * 30);
  await page.mouse.up();
  await tablet.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await page.getByRole('button', { name: 'Dokončit objednávku' }).click();
  await expect(page.getByTestId('order-status')).toHaveText('Ke schválení');

  const manager = await (await browser.newContext()).newPage();
  await manager.goto('/prihlaseni');
  await manager.getByLabel('Uživatelské jméno').fill('manazer');
  await manager.getByLabel('Heslo').fill('Barkleys123!');
  await manager.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(manager.getByText('Dobrý den, Marie')).toBeVisible();
  await manager.goto('/schvalovani');
  await manager.getByRole('row').filter({ hasText: 'Iva Malá' }).getByRole('button', { name: 'Schválit' }).click();
  await expect(manager.getByRole('status')).toContainText('byla schválena');
  await page.reload();
  await expect(page.getByTestId('order-status')).toHaveText('Dokončeno');
});
