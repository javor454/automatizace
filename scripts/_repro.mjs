import { chromium } from '@playwright/test';
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1360, height: 900 } });
const t0 = Date.now(); const ts = () => ((Date.now() - t0) / 1000).toFixed(2);
p.on('framenavigated', (f) => { if (f === p.mainFrame()) console.log(ts(), 'NAV', f.url()); });
p.on('request', (r) => { if (r.url().includes('/api/') && !r.url().includes('events')) console.log(ts(), 'REQ', r.method(), r.url().replace('http://localhost:4200', '')); });
await p.exposeFunction('logUrl', (u) => console.log(ts(), 'PUSHSTATE', u));
await p.addInitScript(() => {
  for (const m of ['pushState', 'replaceState']) { const o = history[m]; history[m] = function (...a) { window.logUrl(m + ' ' + a[2]); return o.apply(this, a); }; }
  window.addEventListener('popstate', () => window.logUrl('POPSTATE ' + location.pathname));
});
await p.goto('http://localhost:4200/lekce/0.2'); await p.locator('.lesson-section').first().waitFor();
for (let i = 0; i < 8; i++) { const bt = p.getByRole('button', { name: 'Pokračovat ↓' }); if (!(await bt.count())) break; await bt.click(); await p.waitForTimeout(200); }
// sort exercise: try each card in each bin
const sort = p.locator('.sort').first();
for (let k = 0; k < 30 && (await sort.locator('.sort-pool .sort-card').count()); k++) {
  const card = sort.locator('.sort-pool .sort-card').first(); const text = await card.textContent();
  for (const bin of await sort.getByRole('button', { name: /Skupina/ }).all()) { await card.click().catch(() => {}); await bin.click(); if (!(await sort.locator('.sort-pool .sort-card', { hasText: text }).count())) break; }
}
for (const q of await p.locator('.quiz').all()) { for (const o of await q.locator('.quiz-option').all()) { if (await q.locator('.ex-done').count()) break; await o.click(); } }
console.log(ts(), 'footer', JSON.stringify(await p.locator('.lesson-footer').innerText()));
await p.getByRole('button', { name: /Dokončit lekci/ }).click();
for (let i = 0; i < 20; i++) { await p.waitForTimeout(300); const h = await p.locator('h1').first().innerText().catch(() => '?'); console.log(ts(), 'URL', p.url().replace('http://localhost:4200', ''), '|', h); }
await b.close();
