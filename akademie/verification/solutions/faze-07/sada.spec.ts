import { test, expect } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { ClientsPage } from '../pages/ClientsPage';
import { OrderPage } from '../pages/OrderPage';

test.describe('Barkleys pro poradce', () => {
  test.beforeEach(async ({ page }) => {
    await page.request.post('/api/test/reset');
    await new LoginPage(page).login('poradce', 'Petra');
  });

  test('hledání najde jednu klientku', async ({ page }) => {
    const clients = new ClientsPage(page);
    await clients.search('Dvořáková');
    await expect(clients.rows()).toHaveCount(1);
  });

  test('první stránka má 10 klientů', async ({ page }) => {
    await page.goto('/klienti');
    await expect(new ClientsPage(page).rows()).toHaveCount(10);
  });

  test('koncept spořicího účtu se uloží', async ({ page }) => {
    const order = new OrderPage(page);
    await order.startForClient(1);
    await order.chooseSavings('1000');
    await order.saveDraft();
    await expect(page.getByTestId('order-status')).toHaveText('Koncept');
  });

  const cases: [string, string][] = [['100000', '4 000 Kč'], ['250000', '10 000 Kč'], ['300000', '11 000 Kč']];
  for (const [deposit, interest] of cases) {
    test(`úrok z vkladu ${deposit} Kč`, async ({ page }) => {
      const order = new OrderPage(page);
      await order.startForClient(1);
      await order.chooseSavings(deposit);
      await expect(order.interest()).toHaveText(interest);
    });
  }
});
