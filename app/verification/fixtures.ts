// Shared fixtures for Barkleys verification. Every test starts from a fresh seed, with latency
// off and flags taken from VERIFY_FLAGS (set by the bug runner) or cleared.
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const APP = process.env.VERIFY_APP_URL ?? 'http://localhost:3100';
export const SIGN = process.env.VERIFY_SIGN_URL ?? 'http://localhost:3101';
export const PASSWORD = 'Barkleys123!';
export const NBSP = '\u00a0';

export const controlToken = () => readFileSync(resolve(ROOT, '.data/control-token'), 'utf8').trim();

export type Flags = { active?: string[]; sabotage?: string[]; features?: Record<string, boolean> };

export type Ctl = {
  api: APIRequestContext;
  reset: () => Promise<void>;
  flags: (f: Flags) => Promise<void>;
  clearFlags: () => Promise<void>;
  latency: (on: boolean) => Promise<void>;
  /** Flags the bug runner asked for, merged with the test's own needs (e.g. features). */
  withEnvFlags: (f: Flags) => Promise<void>;
};

const ALL_BUGS = Array.from({ length: 22 }, (_, i) => `B${String(i + 1).padStart(2, '0')}`);

/**
 * Flags requested by the bug runner. VERIFY_MODE derives them from the test's own ID
 * (title prefix Bxx/Pxx): on = only this one, off = none, isolation = all other bugs.
 */
function envFlags(title: string): Flags | null {
  if (process.env.VERIFY_FLAGS) return JSON.parse(process.env.VERIFY_FLAGS);
  const mode = process.env.VERIFY_MODE;
  const id = title.split(' ')[0];
  if (!mode || !/^[BP]\d{2}$/.test(id)) return null;
  const isBugId = id.startsWith('B');
  if (mode === 'on') return isBugId ? { active: [id] } : { sabotage: [id] };
  if (mode === 'isolation') return { active: ALL_BUGS.filter((b) => b !== id) };
  return { active: [] };
}

export const test = base.extend<{ ctl: Ctl }>({
  ctl: [
    async ({ playwright }, use, testInfo) => {
      const requested = envFlags(testInfo.title);
      const api = await playwright.request.newContext({ baseURL: APP, extraHTTPHeaders: { 'x-akademie-token': controlToken() } });
      const ctl: Ctl = {
        api,
        reset: async () => { expect((await api.post('/api/test/reset')).ok()).toBeTruthy(); },
        flags: async (f) => { expect((await api.put('/__control/bugs', { data: f })).ok()).toBeTruthy(); },
        clearFlags: async () => { expect((await api.delete('/__control/bugs')).ok()).toBeTruthy(); },
        latency: async (on) => { expect((await api.put('/__control/settings', { data: { latency: on } })).ok()).toBeTruthy(); },
        withEnvFlags: async (f) => {
          const e = requested ?? {};
          await ctl.flags({
            active: [...(e.active ?? []), ...(f.active ?? [])],
            sabotage: [...(e.sabotage ?? []), ...(f.sabotage ?? [])],
            features: { ...(e.features ?? {}), ...(f.features ?? {}) },
          });
        },
      };
      await ctl.reset();
      await ctl.latency(false);
      if (requested) await ctl.flags(requested);
      else await ctl.clearFlags();
      await use(ctl);
      await ctl.clearFlags();
      await api.dispose();
    },
    { auto: true },
  ],
});

export { expect };

export async function loginApi(page: Page, login: string) {
  const res = await page.request.post(`${APP}/api/auth/login`, { data: { login, password: PASSWORD } });
  expect(res.ok(), `login ${login}`).toBeTruthy();
}

export async function loginUi(page: Page, login: string, password = PASSWORD) {
  await page.goto('/prihlaseni');
  await page.getByLabel('Uživatelské jméno').fill(login);
  await page.getByLabel('Heslo').fill(password);
  await page.getByRole('button', { name: 'Přihlásit se' }).click();
}

let rcSeq = Math.floor(Math.random() * 500);
/** Valid 10-digit RČ for an adult born on the given date. */
export function makeRc(birth = '1990-05-15', female = false): string {
  const [y, m, d] = birth.split('-').map(Number);
  const head = `${String(y % 100).padStart(2, '0')}${String(m + (female ? 50 : 0)).padStart(2, '0')}${String(d).padStart(2, '0')}`;
  for (;;) {
    rcSeq = (rcSeq + 1) % 1000;
    const first9 = `${head}${String(rcSeq).padStart(3, '0')}`;
    const check = (11 - ((Number(first9) * 10) % 11)) % 11;
    if (check < 10) return `${first9.slice(0, 6)}/${first9.slice(6)}${check}`;
  }
}

export const validClient = (over: Record<string, string> = {}) => ({
  firstName: 'Alžběta',
  lastName: 'Zkušební',
  rc: makeRc('1991-03-08', true),
  email: 'alzbeta.zkusebni@example.cz',
  phone: '+420 777 111 222',
  street: 'Testovací 1',
  city: 'Praha',
  psc: '110 00',
  ...over,
});

export async function createClientApi(page: Page, over: Record<string, string> = {}) {
  const res = await page.request.post(`${APP}/api/clients`, { data: validClient(over) });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).client as { id: number; firstName: string; lastName: string; rc: string };
}

export async function createOrderApi(page: Page, clientId: number, product: string, params: Record<string, unknown>) {
  const res = await page.request.post(`${APP}/api/orders`, { data: { clientId, product, params } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).order as { id: number; number: string; status: string };
}

export async function submitAndSignApi(page: Page, orderId: number) {
  expect((await page.request.post(`${APP}/api/orders/${orderId}/submit`, { data: { termsAccepted: true } })).ok()).toBeTruthy();
  const strokes = [[[10, 50], [60, 20], [110, 60], [160, 25]]];
  const sig = await page.request.post(`${SIGN}/api/signatures`, { data: { orderId, strokes } });
  const { signatureId } = await sig.json();
  const res = await page.request.post(`${APP}/api/orders/${orderId}/sign`, { data: { signatureId } });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()).order as { id: number; number: string; status: string; documentId: number | null };
}

/** Number of stroked line segments drawn in a PDF (inflates all content streams). */
export function pdfLineSegments(pdf: Buffer): number {
  let count = 0;
  const raw = pdf.toString('latin1');
  const re = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    const start = m.index + m[0].length;
    const end = raw.indexOf('endstream', start);
    try {
      const text = inflateSync(pdf.subarray(start, end)).toString('latin1');
      count += (text.match(/ l\n/g) ?? []).length;
    } catch { /* not a flate stream */ }
  }
  return count;
}

/** Draws a wavy signature on the tablet canvas inside the iframe. */
export async function drawSignature(page: Page, length = 20) {
  const canvas = page.frameLocator('iframe[title="Podpisový tablet"]').getByLabel('Plocha pro podpis');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 30, box.y + 100);
  await page.mouse.down();
  for (let i = 1; i <= length; i++) {
    await page.mouse.move(box.x + 30 + i * 18, box.y + 100 - Math.sin(i / 2) * 40, { steps: 2 });
  }
  await page.mouse.up();
}

/** Walks the wizard for a client up to the signature step. */
export async function wizardToSignature(page: Page, clientId: number, fill: (page: Page) => Promise<void>) {
  await page.goto(`/objednavky/nova?klient=${clientId}`);
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await fill(page);
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await page.getByLabel('Klient souhlasí s obchodními podmínkami').check();
  await page.getByRole('button', { name: 'Pokračovat' }).click();
  await expect(page.getByRole('heading', { name: 'Podpis' })).toBeVisible();
}

export async function signInIframe(page: Page) {
  const frame = page.frameLocator('iframe[title="Podpisový tablet"]');
  await frame.getByRole('button', { name: 'Připojit tablet' }).click();
  await expect(frame.getByLabel('Plocha pro podpis')).toBeVisible();
  await drawSignature(page);
  await frame.getByRole('button', { name: 'Potvrdit podpis' }).click();
}

export async function fillSavings(page: Page, amount = '100000') {
  await page.getByLabel('Spořicí účet').check();
  await page.getByLabel('Počáteční vklad (Kč)').fill(amount);
}

export async function fillCard(page: Page, limit: string, income = '100000') {
  await page.getByLabel('Kreditní karta').check();
  await page.getByLabel('Úvěrový limit (Kč)').fill(limit);
  await page.getByLabel('Čistý měsíční příjem (Kč)').fill(income);
}
