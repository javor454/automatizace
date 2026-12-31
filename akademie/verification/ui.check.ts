// Akademie UI in the browser: screens, widgets, gamification, Žofré, Jirkův panel.
import { test, expect, type Page } from '@playwright/test';
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { api, clearTests, copyInto, freshStudent, once, state, AK, PROGRESS, ROOT, SOLUTIONS, TESTS } from './helpers';

test.describe.configure({ mode: 'default' });

const reveal = async (page: Page) => {
  await page.locator('.lesson-section').first().waitFor();
  for (let i = 0; i < 8; i++) {
    const b = page.getByRole('button', { name: 'Pokračovat ↓' });
    if (!(await b.count())) break;
    const n = await page.locator('.lesson-section').count();
    await b.click();
    await expect(page.locator('.lesson-section')).toHaveCount(n + 1);
  }
};

test.beforeAll(async () => {
  await once('ui', async () => { await api('/api/jirka/reset', { confirm: 'RESET' }, true); clearTests(); });
});

test('AK-UI-01 uvítání se Žofrým, jméno a přechod na mapu', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/vitej$/);
  await expect(page.getByRole('img', { name: /Žofré/ })).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Pokračovat →' }).click();
  await page.getByLabel('Tvoje jméno').fill('Jana');
  await page.getByRole('button', { name: /Vyrážíme/ }).click();
  await expect(page.getByRole('heading', { name: 'Ahoj, Jana! 👋' })).toBeVisible();
  expect((await state()).student.name).toBe('Jana');
});

test('AK-UI-02 mapa s 11 destinacemi a cílem, stavy zamčeno/aktuální', async ({ page }) => {
  await page.goto('/');
  const map = page.getByRole('group', { name: 'Mapa výletu' });
  await expect(map.getByRole('link')).toHaveCount(12);
  await expect(map.getByRole('link', { name: 'Pelíšek (aktuální)' })).toBeVisible();
  await expect(map.getByRole('link', { name: 'Dílna pod sopkou (zamčeno)' })).toBeVisible();
  await expect(map.getByRole('link', { name: 'Cíl: Barkleys HQ (zamčeno)' })).toBeVisible();
  await map.getByRole('link', { name: 'Pelíšek (aktuální)' }).click();
  await expect(page).toHaveURL(/\/faze\/0$/);
});

test('AK-UI-03 přehled fáze: cíl, lekce s odhadem času, mise, Pokračovat', async ({ page }) => {
  await page.goto('/faze/0');
  await expect(page.getByRole('heading', { name: 'Proč?' })).toBeVisible();
  await expect(page.getByText('🎯 Pochopit, k čemu je automatizace')).toBeVisible();
  await expect(page.getByRole('link', { name: '0.1 Co je automatický test' })).toBeVisible();
  await expect(page.getByText('⏱️ ~30 min').first()).toBeVisible();
  await expect(page.getByText('Mise: Ruční průzkum')).toBeVisible();
  await page.getByRole('link', { name: /Pokračovat lekcí 0.1/ }).click();
  await expect(page).toHaveURL(/\/lekce\/0\.1$/);
});

test('AK-UI-04 lekce: postupné sekce, dokončení až po cvičeních', async ({ page }) => {
  await page.goto('/lekce/0.1');
  await expect(page.locator('.lesson-section')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /Dokončit lekci/ })).toBeDisabled();
  await reveal(page);
  await expect(page.locator('.lesson-section')).toHaveCount(3);
  await expect(page.getByText(/Zbývá dokončit cvičení: 2/)).toBeVisible();
});

test('AK-UI-04 přechod na další lekci nepřenese cvičení ani stav widgetů', async ({ page }) => {
  await api('/api/jirka/unlock', { phase: 1 }, true);
  for (const l of ['1.1']) await api(`/api/lessons/${l}/complete`, {});
  await page.goto('/lekce/1.1');
  await reveal(page);
  await page.getByRole('link', { name: 'Pokračovat →' }).click();
  await expect(page).toHaveURL(/\/lekce\/1\.2$/);
  await expect(page.getByRole('heading', { name: '1.2 Terminál bez strachu' })).toBeVisible();
  await reveal(page);
  const input = page.getByLabel('Příkaz');
  for (const cmd of ['pwd', 'ls', 'cd automatizace', 'ls', 'cd tests', 'cd ..', 'node -v']) { await input.fill(cmd); await input.press('Enter'); }
  for (const q of await page.locator('.quiz').all()) {
    for (const o of await q.locator('.quiz-option').all()) { if (await q.locator('.ex-done').count()) break; await o.click(); }
  }
  await expect(page.getByRole('button', { name: /Dokončit lekci/ })).toBeEnabled();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorX)).toBe('none');
  await api('/api/jirka/unlock', { phase: 0 }, true);
});

test('AK-UI-04 nechtěné Zpět prohlížeče z lekce se nejdřív zeptá', async ({ page }) => {
  await page.goto('/faze/0');
  await page.getByRole('link', { name: '0.1 Co je automatický test' }).click();
  await expect(page).toHaveURL(/\/lekce\/0\.1$/);
  await page.waitForTimeout(1700);
  page.once('dialog', (d) => d.dismiss());
  await page.goBack();
  await expect(page).toHaveURL(/\/lekce\/0\.1$/);
  await expect(page.getByRole('heading', { name: '0.1 Co je automatický test' })).toBeVisible();
  await page.waitForTimeout(1700);
  page.once('dialog', (d) => d.accept());
  await page.goBack();
  await expect(page).not.toHaveURL(/\/lekce\/0\.1$/);
});

test('AK-W-02 kvíz: vysvětlení odpovědí a +10 XP za první pokus bez chyby', async ({ page }) => {
  await page.goto('/lekce/0.1');
  await reveal(page);
  const before = (await state()).xp;
  await page.getByRole('button', { name: 'Test case zapsaný tak, aby ho uměl spustit počítač' }).click();
  await expect(page.getByText(/Přesně tak. Kroky i očekávaný výsledek/)).toBeVisible();
  await expect.poll(async () => (await state()).xp).toBe(before + 10);
  await page.getByRole('button', { name: 'Najdou úplně všechny bugy' }).click();
  await expect(page.getByText(/Test ověří jen to, co do něj napíšeš/)).toBeVisible();
  for (const t of ['Spustí se za pár vteřin, klidně i ve tři ráno', 'Dělají kroky pokaždé stejně, nic nepřeskočí', 'Hlídají, že se nerozbilo něco, co už fungovalo']) {
    await page.getByRole('button', { name: t }).click();
  }
  await expect(page.locator('.quiz .ex-done')).toHaveCount(2);
  expect((await state()).xp).toBe(before + 10);
});

test('AK-GAM-01 dokončení lekce dá 20 XP a pustí dál', async ({ page }) => {
  await page.goto('/lekce/0.1');
  await reveal(page);
  const before = (await state()).xp;
  await page.getByRole('button', { name: 'Dokončit lekci (+20 XP)' }).click();
  await expect(page).toHaveURL(/\/lekce\/0\.2$/);
  expect((await state()).xp).toBe(before + 20);
});

test('AK-W-03 Compare propojí krok test casu s řádky kódu', async ({ page }) => {
  await page.goto('/lekce/0.1');
  const compare = page.locator('.compare');
  await compare.getByRole('cell', { name: 'Klikni na tlačítko Přihlásit se' }).hover();
  await expect(compare.locator('.code-line.hl')).toHaveCount(1);
  await expect(compare.locator('.code-line.hl')).toContainText("getByRole('button'");
});

test('AK-W-01 Žofré má 6 nálad jako SVG', async ({ page }) => {
  await page.goto('/lekce/0.1');
  await reveal(page);
  await expect(page.getByRole('img', { name: 'Žofré (vita)' }).first()).toBeVisible();
  await expect(page.getByRole('img', { name: 'Žofré (slavi)' }).first()).toBeVisible();
  const src = readFileSync(resolve(ROOT, 'akademie/web/src/components/Zofre.tsx'), 'utf8');
  for (const m of ['vita', 'vysvetluje', 'premysli', 'varuje', 'slavi', 'unaveny']) expect(src).toContain(`'${m}'`);
});

test('AK-W-11 animace s ovládáním přehrát/pauza/znovu', async ({ page }) => {
  await page.goto('/lekce/0.1');
  const anim = page.locator('.animation').first();
  // starts paused on the first frame
  await expect(anim.locator('.anim-dots span').first()).toHaveClass(/on/);
  await expect(anim.getByRole('button', { name: 'Přehrát', exact: true })).toHaveCSS('background-color', 'rgb(255, 122, 89)');
  await anim.getByRole('button', { name: 'Přehrát', exact: true }).click();
  await expect(anim.getByRole('button', { name: 'Pozastavit' })).toBeVisible();
  const play = await anim.getByRole('button', { name: 'Pozastavit' }).boundingBox();
  const replay = await anim.getByRole('button', { name: 'Přehrát znovu' }).boundingBox();
  expect(Math.round(play!.width)).toBe(Math.round(replay!.width));
  await anim.getByRole('button', { name: 'Přehrát znovu' }).click();
  await expect(anim.locator('.anim-dots .on')).toHaveCount(1);
});

test('AK-W-09 roztřídění kartiček do skupin', async ({ page }) => {
  await page.goto('/lekce/0.2');
  await reveal(page);
  const sort = page.locator('.sort').first();
  const cards = sort.locator('.sort-pool .sort-card');
  const n = await cards.count();
  expect(n).toBeGreaterThan(3);
  await cards.first().click();
  await expect(cards.first()).toHaveClass(/selected/);
  await sort.getByRole('button', { name: /Skupina/ }).first().click();
  // either placed (one card fewer) or rejected (selection cleared)
  await expect(sort.locator('.sort-card.selected')).toHaveCount(0);
});

test('AK-W-13 pojem ze slovníčku ukáže tooltip', async ({ page }) => {
  await page.goto('/lekce/0.1');
  await page.locator('.term').first().hover();
  await expect(page.getByRole('tooltip')).toContainText('test case');
});

test('AK-UI-09 slovníček s hledáním a odkazem na lekci', async ({ page }) => {
  await page.goto('/slovnicek');
  await expect(page.locator('.g-entry').first()).toBeVisible();
  expect(await page.locator('.g-entry').count()).toBeGreaterThan(50);
  await page.getByLabel('Hledat pojem').fill('lokátor');
  await expect(page.locator('.g-entry').first()).toContainText(/lokátor/i);
  await expect(page.locator('.g-entry').first().getByRole('link', { name: /lekce/ })).toBeVisible();
});

test('AK-UI-05 mise: zadání, postupné nápovědy, checklist a kontrola (M0 přes formulář)', async ({ page }) => {
  await api('/api/lessons/0.2/complete', {});
  await page.goto('/mise/M0');
  await expect(page.getByRole('heading', { name: /Mise M0/ })).toBeVisible();
  await page.getByRole('button', { name: 'Potřebuju nápovědu' }).click();
  await expect(page.getByText('Nápověda 1:')).toBeVisible();
  await expect(page.getByText('Nápověda 2:')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ukaž nápovědu 2' }).click();
  await expect(page.getByText('Nápověda 2:')).toBeVisible();
  for (let i = 0; i < 3; i++) {
    if (i > 0) await page.getByRole('button', { name: '+ Další test case' }).click();
    await page.getByLabel('Název').nth(i).fill(`Případ ${i + 1}`);
    await page.locator(`#tc-${i}-step-0`).fill('Otevřu přihlášení');
    await page.locator(`#tc-${i}-step-1`).fill('Kliknu na Přihlásit se');
    await page.getByLabel('Očekávaný výsledek').nth(i).fill('Zobrazí se přehled');
  }
  await page.getByRole('button', { name: 'Uložit test casy' }).click();
  await page.getByRole('button', { name: 'Zkontrolovat misi' }).click();
  await expect(page.getByText('Aspoň jedno hlášení v Bugdexu').locator('..')).toContainText('❌');
  await expect(page.locator('.crit-msg')).toContainText('Bugdexu');
});

test('AK-DEX-03 hlášení bugu se uloží jako markdown a dá +10 XP', async ({ page }) => {
  const before = (await state()).xp;
  await page.goto('/bugdex');
  await page.getByLabel('Oblast').selectOption('Přihlášení');
  await page.getByLabel('Název').fill('Zablokovaný účet se přihlásí');
  await page.getByLabel('Kroky k reprodukci').fill('1. Přihlas se jako blokovany');
  await page.getByLabel('Očekávaný výsledek').fill('Hláška o zablokování');
  await page.getByLabel('Skutečný výsledek').fill('Přihlásí se');
  await page.getByRole('button', { name: /Uložit hlášení/ }).click();
  await expect(page.getByText('🐾 Zablokovaný účet se přihlásí')).toBeVisible();
  const files = readdirSync(join(PROGRESS, 'reports'));
  expect(files.some((f) => f.endsWith('zablokovany-ucet-se-prihlasi.md'))).toBe(true);
  expect((await state()).xp).toBe(before + 10);
});

test('AK-DEX-02 slot se stopou po hlášení', async ({ page }) => {
  await page.goto('/bugdex');
  await expect(page.locator('.bug-card.bug-track')).toHaveCount(1);
  await expect(page.locator('.bug-card.bug-track')).toContainText('Stopa nalezena');
});

test('AK-MIS-04 splněná mise: oslava, XP, odznak a odemknutí', async ({ page }) => {
  await page.goto('/mise/M0');
  await page.getByRole('button', { name: /Zkontrolovat/ }).click();
  await expect(page.getByRole('dialog')).toContainText(/Level \d|Nový odznak: Zvědavý čumák|Mise splněna/);
  const s = await state();
  expect(s.unlockedPhase).toBe(1);
  expect(s.badges.map((b: { id: string }) => b.id)).toContain('zvedavy-cumak');
});

test('AK-DEX-01 v Bugdexu jsou jen bugy odemčených fází', async () => {
  const s = await state();
  expect(s.bugdex.map((b: { slot: string }) => b.slot)).toEqual(['B01']);
});

test('AK-DEX-04 karta chyceného bugu odkazuje na hlášení', async ({ page }) => {
  await api('/api/jirka/bug', { id: 'B01', caught: true }, true);
  await page.goto('/bugdex');
  const card = page.locator('.bug-card.bug-caught');
  await expect(card).toContainText('Prosákla závora');
  await expect(card).toContainText('Tvoje hlášení: Zablokovaný účet se přihlásí');
  await api('/api/jirka/bug', { id: 'B01', caught: false }, true);
});

test('AK-UI-06 Bugdex ukazuje siluety, stopy a chycené bugy', async ({ page }) => {
  await page.goto('/bugdex');
  await expect(page.getByRole('heading', { name: '🐛 Bugdex' })).toBeVisible();
  await expect(page.locator('.bug-card')).toHaveCount(1);
});

test('AK-W-06 cvičný terminál s úkoly', async ({ page }) => {
  await page.goto('/lekce/1.2');
  await reveal(page);
  const input = page.getByLabel('Příkaz');
  for (const cmd of ['pwd', 'ls', 'cd automatizace', 'ls', 'cd tests', 'cd ..', 'node -v']) {
    await input.fill(cmd);
    await input.press('Enter');
  }
  await expect(page.locator('.terminal-ex .ex-done')).toBeVisible();
  await expect(page.locator('.terminal')).toContainText('/Users/ty');
});

test('AK-W-10 kroky s automatickou kontrolou', async ({ page }) => {
  await page.goto('/lekce/1.1');
  await reveal(page);
  const steps = page.locator('.steps').first();
  await steps.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(steps.locator('.step.done')).toHaveCount(1);
  await steps.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(steps.locator('.step.done')).toHaveCount(2);
  await steps.getByRole('button', { name: 'Hotovo ✓' }).click();
  await steps.getByRole('button', { name: 'Hotovo ✓' }).click();
  await expect(steps.locator('.ex-done')).toBeVisible();
});

test('AK-W-12 tlačítko pro otevření ve VS Code', async ({ page }) => {
  await page.goto('/lekce/1.6');
  await reveal(page);
  const link = page.getByRole('link', { name: /Otevřít tests\/faze-01 ve VS Code/ }).first();
  await expect(link).toHaveAttribute('href', `vscode://file${ROOT}/tests/faze-01`);
});

test('AK-SET-02 lekce 1.3 ukáže připravený fork bez zakládání účtu', async ({ page }) => {
  await api('/api/student', { githubUser: 'studentka' });
  await page.goto('/lekce/1.3');
  await reveal(page);
  await expect(page.getByRole('link', { name: 'github.com/studentka/automatizace' })).toHaveAttribute('href', 'https://github.com/studentka/automatizace');
  await expect(page.getByRole('button', { name: 'Přepnout na můj fork' })).toHaveCount(0);
});

test('AK-SET-03 GitHub uživatel se zjistí z remote origin', () => {
  const main = readFileSync(resolve(ROOT, 'akademie/server/main.ts'), 'utf8');
  expect(main).toContain('originRepo().then');
  expect(main).toContain('s.student.githubUser = origin.owner');
});

test('AK-SET-04 lekce 1.4 vede commitem a pushem přes Source Control', () => {
  const l = readFileSync(resolve(ROOT, 'akademie/content/faze-01/lekce-04.mdx'), 'utf8');
  expect(l).toContain('Source Control');
  expect(l).toMatch(/Přihlas VS Code ke GitHubu/);
});

test('AK-SET-05 lekce 1.5 instalace Claude Code s kontrolou', () => {
  const l = readFileSync(resolve(ROOT, 'akademie/content/faze-01/lekce-05.mdx'), 'utf8');
  expect(l).toContain('check="claude-code-extension"');
});

test('AK-UI-07 Zadání s ID požadavků a odemykáním sekcí', async ({ page }) => {
  await page.goto('/zadani');
  await expect(page.getByRole('heading', { name: 'Přihlášení' })).toBeVisible();
  await expect(page.getByText('Z-PRI-06')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'REST API' })).toHaveCount(0);
});

test('AK-REQ-01 Zadání pokrývá všechny oblasti', async () => {
  const z = JSON.parse(readFileSync(resolve(ROOT, 'akademie/content/zadani.json'), 'utf8'));
  expect(z.map((s: { title: string }) => s.title)).toEqual(expect.arrayContaining([
    'Přihlášení', 'Role a oprávnění', 'Klienti: seznam a hledání', 'Založení a úprava klienta', 'Detail klienta', 'Produkty',
    'Objednávky', 'Schvalování', 'Podpis na tabletu', 'Smlouvy', 'Uživatelé (admin)', 'REST API', 'Poznámky ke klientovi (novinka)',
  ]));
});

test('AK-REQ-02 každý bug jde poznat jen podle Zadání', async () => {
  const z = readFileSync(resolve(ROOT, 'akademie/content/zadani.json'), 'utf8');
  const needles = ['Zablokovaný uživatel se nesmí přihlásit', 'byl založen.', 'u žen (měsíc +50)', 's lomítkem i bez něj', 'žádný klient neztratí',
    'dělitelné 11', 'přesně 9 číslic', 'přesně 5 číslic', 's lomítkem nebo bez', 'detail hned ukazuje nové hodnoty', '11 000 Kč',
    'nad 50 000 Kč musí schválit', 'v měně účtu', 'Přístup odepřen', 'čtyř očí', 'jiné pobočky', 'Krátký nebo prázdný podpis',
    'nikdy nečeká donekonečna', 'smlouva-{číslo objednávky}.pdf', 'nikdy neobsahují hesla', 'zlaté', 'od nejnovější'];
  for (const n of needles) expect(z, n).toContain(n);
});

test('AK-REQ-03 Zadání neobsahuje bugy', async () => {
  const z = readFileSync(resolve(ROOT, 'akademie/content/zadani.json'), 'utf8');
  expect(z).not.toMatch(/\bbug|B\d{2}\b/i);
});

test('AK-REQ-04 sekce API a Poznámky se odemknou s fází', async ({ page }) => {
  await api('/api/jirka/unlock', { phase: 8 }, true);
  await page.goto('/zadani');
  await expect(page.getByRole('heading', { name: 'REST API' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Poznámky/ })).toHaveCount(0);
  await api('/api/jirka/unlock', { phase: 1 }, true);
});

test('AK-REQ-05 každý požadavek má ID', async () => {
  const z = JSON.parse(readFileSync(resolve(ROOT, 'akademie/content/zadani.json'), 'utf8'));
  for (const s of z) for (const r of s.items) expect(r.id).toMatch(/^Z-[A-Z]{3}-\d{2}$/);
});

test('AK-UI-10 lišta tréninku: časovač, XP, level, Bugdex', async ({ page }) => {
  await page.goto('/');
  const bar = page.getByLabel('Trénink');
  await bar.getByRole('button', { name: '▶ Začít trénink' }).click();
  await expect(bar.getByText(/● Trénink/)).toBeVisible();
  await expect(bar).toContainText('Lvl');
  await expect(bar).toContainText('XP');
  await expect(bar.getByRole('link', { name: /🐛/ })).toBeVisible();
  await bar.getByRole('button', { name: 'Ukončit' }).click();
  await expect(bar.getByRole('button', { name: '▶ Začít trénink' })).toBeVisible();
  expect((await state()).stats.running).toBe(false);
});

test('AK-GAM-02 nový level má celoobrazovkovou oslavu', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('group', { name: 'Mapa výletu' })).toBeVisible();
  await page.waitForTimeout(500); // let the event stream connect
  const s = await state();
  await api('/api/jirka/xp', { amount: s.level.nextXp - s.xp + 1 }, true);
  await expect(page.getByRole('dialog')).toContainText(`Level ${s.level.index + 2}: ${s.levels[s.level.index + 1].title}`);
  await page.getByRole('button', { name: 'Pokračovat' }).click();
});

test('AK-ZOF-01 Žofré je vždy vidět a slaví při oslavě', async ({ page }) => {
  await page.goto('/profil');
  await expect(page.locator('.zofre-corner').getByRole('img', { name: /Žofré/ })).toBeVisible();
  await page.waitForTimeout(500); // let the event stream connect
  const s = await state();
  await api('/api/jirka/xp', { amount: s.level.nextXp - s.xp + 1 }, true);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.zofre-corner').getByRole('img', { name: 'Žofré (slavi)' })).toBeVisible();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
});

test('AK-ZOF-02 kontextová rada na každé obrazovce', async ({ page }) => {
  for (const [url, text] of [['/', 'blikající destinaci'], ['/bugdex', 'stopu'], ['/zadani', 'zadání od produktu']]) {
    await page.goto(url);
    await expect(page.getByRole('note')).toContainText(text);
  }
});

test('AK-ZOF-03 Zeptej se Žofrého zkopíruje prompt bez spoilerů', async ({ page }) => {
  await page.goto('/lekce/0.1');
  await page.getByRole('button', { name: /zeptám se Žofrého/ }).click();
  await expect(page.getByText(/Zkopírováno/)).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('Lekce 0.1');
  expect(clip).toContain('Řešení mi zatím neříkej');
  expect(clip).not.toMatch(/B\d{2}|sabot/i);
});

test('AK-UI-12 zvuky jdou vypnout', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Vypnout zvuky' }).click();
  await expect(page.getByRole('button', { name: 'Zapnout zvuky' })).toBeVisible();
  expect((await state()).settings.sound).toBe(false);
  await page.getByRole('button', { name: 'Zapnout zvuky' }).click();
});

test('AK-UI-11 hravý vzhled odlišný od Barkleys, respektuje omezení animací', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(255, 248, 239)');
  const css = readdirSync(resolve(ROOT, 'akademie/web/dist/assets')).filter((f) => f.endsWith('.css')).map((f) => readFileSync(resolve(ROOT, 'akademie/web/dist/assets', f), 'utf8')).join('');
  expect(css).toContain('prefers-reduced-motion');
});

test('AK-UI-08 profil: level, XP, hodiny, série, odznaky, statistiky', async ({ page }) => {
  await page.goto('/profil');
  await expect(page.getByText('odtrénováno celkem')).toBeVisible();
  await expect(page.getByText(/dní v řadě/)).toBeVisible();
  await expect(page.getByRole('img', { name: /Odznak/ })).toHaveCount(12);
  await expect(page.getByRole('img', { name: 'Odznak Zvědavý čumák' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Odznak Mistr dílny (zatím nezískán)' })).toBeVisible();
});

test('AK-GAM-03 každá fáze má vlastní odznak', async () => {
  const phases = JSON.parse(readFileSync(resolve(ROOT, 'akademie/content/phases.json'), 'utf8'));
  const badge = readFileSync(resolve(ROOT, 'akademie/web/src/components/Badge.tsx'), 'utf8');
  for (const p of phases) expect(badge, p.badge.id).toContain(p.badge.id);
  expect(new Set(phases.map((p: { badge: { id: string } }) => p.badge.id)).size).toBe(11);
});

test('AK-RUN-01 indikátor Barkleys s tlačítky v hlavičce', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText(/Barkleys: běží/)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Otevřít Barkleys' })).toHaveAttribute('href', 'http://localhost:3200');
  await page.getByRole('button', { name: 'Resetovat data' }).click();
  await expect(page.getByText(/zase jako nová/)).toBeVisible();
});

test('AK-RUN-02 spadlý Barkleys se sám znovu spustí', async () => {
  const pid = execSync('lsof -ti tcp:3200 -sTCP:LISTEN').toString().trim().split('\n')[0];
  execSync(`kill ${pid}`);
  await expect.poll(async () => {
    try { return (await fetch('http://localhost:3200/api/health')).ok; } catch { return false; }
  }, { timeout: 15_000 }).toBe(true);
});

test('AK-RUN-03 kontrola běží na ověřovací instanci, hlavní data zůstanou', async ({ page }) => {
  await page.request.post('http://localhost:3200/api/auth/login', { data: { login: 'poradce', password: 'Barkleys123!' } });
  await page.request.post('http://localhost:3200/api/clients', { data: {
    firstName: 'Hlavní', lastName: 'Instance', rc: '880405/2301', email: 'h@example.cz', phone: '777111222', street: 'A 1', city: 'Praha', psc: '11000',
  } });
  await api('/api/jirka/unlock', { phase: 2 }, true);
  copyInto(resolve(SOLUTIONS, 'faze-02'), 'faze-02');
  const statuses = new Set<string>();
  const poll = setInterval(async () => { try { statuses.add((await state()).barkleys); } catch { /* ignore */ } }, 300);
  await api('/api/missions/M2/main/check', {});
  clearInterval(poll);
  expect(statuses.has('verifying')).toBe(true);
  const list = await (await page.request.get('http://localhost:3200/api/clients?q=Instance')).json();
  expect(list.total).toBe(1);
});

test('AK-RUN-06 výsledek testu s vysvětlením a tlačítky', async ({ page }) => {
  mkdirSync(join(TESTS, 'faze-02'), { recursive: true });
  writeFileSync(join(TESTS, 'faze-02/spatny.spec.ts'), `import { test, expect } from '@playwright/test';
test('špatný pozdrav', async ({ page }) => {
  await page.goto('/prihlaseni');
  await expect(page.getByRole('button', { name: 'Prihlasit' })).toBeVisible({ timeout: 1500 });
});
`);
  for (const l of ['2.1', '2.2', '2.3']) await api(`/api/lessons/${l}/complete`, {});
  await page.goto('/mise/M2');
  await page.getByRole('button', { name: /Zkontrolovat/ }).click();
  const result = page.locator('.test-result.fail').first();
  await expect(result).toContainText('Co se stalo:', { timeout: 120_000 });
  await expect(result.getByRole('button', { name: /Otevřít trace/ })).toBeVisible();
  await expect(result.getByRole('link', { name: /Otevřít test ve VS Code/ })).toHaveAttribute('href', /vscode:\/\/file.*spatny\.spec\.ts:\d+/);
  await expect(result.getByRole('button', { name: /Zeptej se Žofrého/ })).toBeVisible();
  await expect(page.locator('.zofre-corner').getByRole('img', { name: 'Žofré (premysli)' })).toBeVisible();
});

test('AK-W-05 lokátorová laboratoř vyhodnotí lokátor proti Barkleys', async ({ page }) => {
  await api('/api/jirka/unlock', { phase: 4 }, true);
  await page.goto('/lekce/4.2');
  await reveal(page);
  const lab = page.locator('.locator-lab').first();
  await lab.getByRole('textbox').fill("page.getByRole('button', { name: 'Hledat' })");
  await lab.getByRole('button', { name: 'Vyzkoušet' }).click();
  await expect(lab.getByText(/Nalezeno: 1/)).toBeVisible({ timeout: 30_000 });
  await expect(lab.getByRole('img', { name: /zvýrazněnými/ })).toBeVisible();
  await expect(lab.locator('.ex-done')).toBeVisible();
  await lab.getByRole('textbox').fill("page.locator('#x')");
  await lab.getByRole('button', { name: 'Vyzkoušet' }).click();
  await expect(lab.getByRole('alert')).toContainText('nepodporuje');
});

test('AK-W-07 prohlížeč kódu s vysvětlením a úkolem', async ({ page }) => {
  await api('/api/jirka/unlock', { phase: 3 }, true);
  await page.goto('/lekce/3.4');
  await reveal(page);
  const ce = page.locator('.code-explorer').first();
  await ce.locator('.code-line').nth(2).click();
  await expect(ce.locator('.code-line.active')).toHaveCount(1);
});

test('AK-W-04 skládání testu z bloků s okamžitou zpětnou vazbou', async ({ page }) => {
  await page.goto('/lekce/3.4');
  await reveal(page);
  const blocks = page.locator('.blocks').first();
  const first = await blocks.locator('.block code').first().textContent();
  await blocks.getByRole('button', { name: 'Posunout dolů' }).first().click();
  await expect(blocks.locator('.block code').nth(1)).toHaveText(first!);
  await blocks.getByRole('button', { name: 'Zkontrolovat' }).click();
  await expect(blocks.locator('.block.right, .block.wrong')).not.toHaveCount(0);
});

test('AK-W-08 rozluštění chybové hlášky', async ({ page }) => {
  await api('/api/jirka/unlock', { phase: 6 }, true);
  await page.goto('/lekce/6.1');
  await reveal(page);
  const dec = page.locator('.error-decoder').first();
  await expect(dec.getByText(/Úkol 1\//)).toBeVisible();
  await dec.locator('.code-line').first().click();
  await expect(dec.locator('.code-line.wrong, .code-line.right')).toHaveCount(1);
});

test('AK-ADM-01 Jirkův panel je chráněný PINem a nikde neodkazovaný', async ({ page }) => {
  await page.goto('/jirka');
  await page.getByLabel('PIN').fill('0000');
  await page.getByRole('button', { name: 'Vstoupit' }).click();
  await expect(page.getByText('Špatný PIN.')).toBeVisible();
  await page.getByLabel('PIN').fill('4564');
  await page.getByRole('button', { name: 'Vstoupit' }).click();
  await expect(page.getByRole('heading', { name: '🔧 Jirkův panel' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('link', { name: /Jirk/ })).toHaveCount(0);
});

async function jirkaLogin(page: Page) {
  await page.goto('/jirka');
  await page.getByLabel('PIN').fill('4564');
  await page.getByRole('button', { name: 'Vstoupit' }).click();
  await expect(page.getByRole('heading', { name: '🔧 Jirkův panel' })).toBeVisible();
}

test('AK-ADM-02 panel: odemknutí fáze, XP, bugy, záloha a reset', async ({ page }) => {
  await jirkaLogin(page);
  const before = (await state()).xp;
  await page.getByRole('button', { name: '+100 XP' }).click();
  await expect.poll(async () => (await state()).xp).toBe(before + 100);
  await page.locator('.jirka-phase').filter({ hasText: '🚀 8' }).getByRole('button', { name: 'Odemknout' }).click();
  await expect.poll(async () => (await state()).unlockedPhase).toBe(8);
  await page.getByRole('row').filter({ hasText: 'B04' }).getByRole('button', { name: 'Označit jako chycený' }).click();
  await expect.poll(async () => JSON.parse(readFileSync(join(PROGRESS, 'bugs.json'), 'utf8')).active.includes('B04')).toBe(false);
  await page.getByRole('button', { name: 'Záloha postupu' }).click();
  await expect.poll(() => readdirSync(PROGRESS).some((f) => f.startsWith('backup-'))).toBe(true);
  page.once('dialog', (d) => d.accept('RESET'));
  await page.getByRole('button', { name: 'Resetovat postup' }).click();
  await expect.poll(async () => (await state()).xp).toBe(0);
});

test('AK-ADM-03 přehled pro Jirku', async ({ page }) => {
  await api('/api/student', { name: 'Jana', welcomed: true });
  await jirkaLogin(page);
  await expect(page.getByText('Fáze 0')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Poslední XP' })).toBeVisible();
  await expect(page.getByText(/Barkleys/).first()).toBeVisible();
});

test('AK-FIN-02 certifikát po dokončení kurzu', async ({ page }) => {
  for (let p = 0; p <= 10; p++) await api('/api/jirka/complete-phase', { phase: p }, true);
  await page.goto('/certifikat');
  await expect(page.getByRole('heading', { name: 'Certifikát' })).toBeVisible();
  await expect(page.locator('.cert-name')).toHaveText('Jana');
  await expect(page.getByText(/h tréninku/)).toBeVisible();
  await expect(page.getByText(/11 odznaků|12 odznaků/)).toBeVisible();
  await expect(page.getByText(/Žofré, senior QA engineer/)).toBeVisible();
  await expect(page.getByRole('button', { name: /Uložit jako PDF/ })).toBeVisible();
});

void existsSync; void freshStudent; void AK;
