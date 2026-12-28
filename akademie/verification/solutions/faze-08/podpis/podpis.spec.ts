import { test, expect } from '@playwright/test';

test('klient podepíše spořicí účet na tabletu', async ({ page }) => {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill('poradce');
  await page.getByLabel('Heslo').fill('Barkleys123!');
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
  await expect(page.getByText('Dobrý den, Petra')).toBeVisible();
  await page.goto('/objednavky/nova?klient=1');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Spořicí účet').check();
  await page.getByLabel('Počáteční vklad (Kč)').fill('5000');
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Klient souhlasí s obchodními podmínkami').check();
  await page.getByRole('button', { name: 'Pokračovat' }).click();

  const tablet = page.frameLocator('iframe[title="Podpisový tablet"]');
  await tablet.getByRole('button', { name: 'Připojit tablet' }).click();
  const plocha = tablet.getByLabel('Plocha pro podpis');
  await expect(plocha).toBeVisible();
  const box = (await plocha.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 100);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + 30 + i * 15, box.y + 100 - (i % 2) * 30);
  await page.mouse.up();
  await tablet.getByRole('button', { name: 'Potvrdit podpis' }).click();
  await expect(page.getByText('Dokument byl podepsán.')).toBeVisible();
  await page.getByRole('button', { name: 'Dokončit objednávku' }).click();
  await expect(page.getByTestId('order-status')).toHaveText('Dokončeno');
});
