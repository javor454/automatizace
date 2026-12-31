import { chromium } from '@playwright/test';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
p.on('framenavigated', (f) => { if (f === p.mainFrame()) console.log(new Date().toISOString().slice(17, 23), 'NAV', f.url()); });
const reveal = async () => { await p.locator('.lesson-section').first().waitFor(); for (let i = 0; i < 8; i++) { const bt = p.getByRole('button', { name: 'Pokračovat ↓' }); if (!(await bt.count())) break; await bt.click(); await p.waitForTimeout(400); } };
await p.goto('http://localhost:4200/lekce/1.1'); await reveal();
const steps = p.locator('.steps').first();
for (let i = 0; i < 4; i++) { const c = steps.getByRole('button', { name: /Zkontrolovat|Hotovo/ }); if (await c.count()) { await c.first().click(); await p.waitForTimeout(1500); } }
for (const q of await p.locator('.quiz').all()) { for (const o of await q.locator('.quiz-option').all()) { if (await q.locator('.ex-done').count()) break; await o.click(); await p.waitForTimeout(150); } }
for (let k=0;k<6;k++){ console.log('footer', k, JSON.stringify(await p.locator('.lesson-footer').innerText()), 'disabled', await p.getByRole('button', { name: /Dokončit lekci/ }).isDisabled(), 'done', await p.locator('.ex-done').count()); await p.waitForTimeout(1000);} 
await p.getByRole('button', { name: /Dokončit lekci/ }).click({ timeout: 5000 }).catch((e) => console.log('click fail'));
for (let s = 0; s < 12; s++) { await p.waitForTimeout(1000); }
console.log('URL after 12s', p.url(), 'h1', await p.locator('h1').first().innerText(), 'sections', await p.locator('.lesson-section').count());
await b.close();
