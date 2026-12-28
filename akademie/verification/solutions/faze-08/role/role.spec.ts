import { test, expect, type Browser } from '@playwright/test';

const users: [string, string][] = [['poradce', 'Petra'], ['admin', 'Adam']];

test.beforeAll(async ({ browser }) => {
  for (const [login, name] of users) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto('/prihlaseni');
    await page.getByLabel('Uživatelské jméno').fill(login);
    await page.getByLabel('Heslo').fill('Barkleys123!');
    await page.getByRole('button', { name: 'Přihlásit se' }).click();
    await expect(page.getByText(`Dobrý den, ${name}`)).toBeVisible();
    await context.storageState({ path: `playwright/.auth/${login}.json` });
    await context.close();
  }
});

const as = (browser: Browser, login: string) => browser.newContext({ storageState: `playwright/.auth/${login}.json` });

test('poradce nesmí na schvalování', async ({ browser }) => {
  const page = await (await as(browser, 'poradce')).newPage();
  await page.goto('/schvalovani');
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
});

test('admin nevidí klienty', async ({ browser }) => {
  const page = await (await as(browser, 'admin')).newPage();
  await page.goto('/prehled');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Klienti', exact: true })).toHaveCount(0);
  await page.goto('/klienti');
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible();
});
