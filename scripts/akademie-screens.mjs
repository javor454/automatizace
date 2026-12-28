// Dev helper: screenshots of Akademie key screens.
import { chromium } from '@playwright/test';

const out = process.argv[2] ?? '/tmp/ak';
const base = process.env.AK_URL ?? 'http://localhost:4000';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, locale: 'cs-CZ' });
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text()); });
const shot = (name, full = false) => page.screenshot({ path: `${out}/${name}.png`, fullPage: full });

await page.goto(base);
await page.waitForTimeout(800);
if (page.url().includes('/vitej')) {
  await shot('01-welcome');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Pokračovat →' }).click();
  await page.getByLabel('Tvoje jméno').fill('Jana');
  await page.getByRole('button', { name: /Vyrážíme/ }).click();
}
await page.waitForTimeout(800);
await shot('02-map');
await page.goto(`${base}/faze/0`);
await page.waitForTimeout(500);
await shot('03-phase');
await page.goto(`${base}/lekce/0.1`);
await page.waitForTimeout(800);
await shot('04-lesson', true);
await page.getByRole('button', { name: 'Pokračovat ↓' }).click();
await page.getByRole('button', { name: /Test case zapsaný/ }).click();
await page.waitForTimeout(300);
await shot('05-quiz', true);
await browser.close();
console.log('ok');
