// Locator lab (AK-W-05): evaluates a *parsed* locator against Barkleys and returns a screenshot
// with the matches highlighted. Nothing typed by the student is ever executed as code.
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { barkleysUrl } from './config.ts';

type Literal = string | number | boolean | RegExp | { [k: string]: Literal };
type Call = { name: string; args: Literal[] };

const METHODS = new Set(['getByRole', 'getByLabel', 'getByText', 'getByPlaceholder', 'getByTestId', 'getByAltText', 'getByTitle', 'filter', 'nth', 'first', 'last']);
const OPTION_KEYS = new Set(['name', 'exact', 'hasText', 'hasNotText', 'level', 'checked', 'selected', 'expanded', 'includeHidden', 'pressed', 'disabled']);

export class ParseError extends Error {}

/** Recursive-descent parser for the safe subset: page.getByX(...).filter({...}).nth(1) */
export function parseLocator(source: string): Call[] {
  let i = 0;
  const s = source.trim().replace(/;$/, '');
  const ws = () => { while (/\s/.test(s[i] ?? '')) i++; };
  const expect = (ch: string) => { ws(); if (s[i] !== ch) throw new ParseError(`Čekala jsem „${ch}“ na pozici ${i + 1}.`); i++; };
  const ident = () => { ws(); const m = s.slice(i).match(/^[A-Za-z_$][\w$]*/); if (!m) throw new ParseError(`Čekala jsem název na pozici ${i + 1}.`); i += m[0].length; return m[0]; };

  const literal = (): Literal => {
    ws();
    const ch = s[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch; i++;
      let out = '';
      while (i < s.length && s[i] !== quote) {
        if (s[i] === '\\') { out += s[i + 1]; i += 2; continue; }
        if (quote === '`' && s[i] === '$' && s[i + 1] === '{') throw new ParseError('Šablony ${…} tu nejdou.');
        out += s[i++];
      }
      if (s[i] !== quote) throw new ParseError('Chybí uzavírací uvozovka.');
      i++;
      return out;
    }
    if (ch === '/') {
      const m = s.slice(i).match(/^\/((?:\\.|[^/\\])+)\/([gimsuy]*)/);
      if (!m) throw new ParseError('Neplatný regulární výraz.');
      i += m[0].length;
      return new RegExp(m[1], m[2]);
    }
    if (ch === '{') {
      i++;
      const obj: Record<string, Literal> = {};
      ws();
      while (s[i] !== '}') {
        const key = ident();
        if (!OPTION_KEYS.has(key)) throw new ParseError(`Volbu „${key}“ laboratoř nezná.`);
        expect(':');
        obj[key] = literal();
        ws();
        if (s[i] === ',') { i++; ws(); }
      }
      i++;
      return obj;
    }
    const num = s.slice(i).match(/^-?\d+/);
    if (num) { i += num[0].length; return Number(num[0]); }
    const bool = s.slice(i).match(/^(true|false)\b/);
    if (bool) { i += bool[0].length; return bool[0] === 'true'; }
    throw new ParseError(`Nerozumím hodnotě na pozici ${i + 1}.`);
  };

  const calls: Call[] = [];
  ws();
  if (s.startsWith('await')) { i += 5; ws(); }
  if (s.slice(i).startsWith('page')) { ident(); expect('.'); }
  for (;;) {
    const name = ident();
    if (!METHODS.has(name)) throw new ParseError(`Metodu „${name}“ laboratoř nepodporuje.`);
    expect('(');
    const args: Literal[] = [];
    ws();
    while (s[i] !== ')') {
      args.push(literal());
      ws();
      if (s[i] === ',') i++;
      ws();
      if (i >= s.length) throw new ParseError('Chybí uzavírací závorka.');
    }
    i++;
    calls.push({ name, args });
    ws();
    if (i >= s.length) break;
    expect('.');
  }
  if (!calls.length || !calls[0].name.startsWith('getBy')) throw new ParseError('Lokátor musí začínat getBy…');
  return calls;
}

function build(page: Page, calls: Call[]): Locator {
  let loc: any = page;
  for (const c of calls) loc = loc[c.name](...c.args);
  return loc as Locator;
}

let browser: Browser | null = null;
const contexts = new Map<string, BrowserContext>();

async function contextFor(login: string): Promise<BrowserContext> {
  browser ??= await chromium.launch();
  let ctx = contexts.get(login);
  if (!ctx) {
    ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'cs-CZ', baseURL: barkleysUrl() });
    contexts.set(login, ctx);
  }
  // Sessions vanish when Barkleys data is reset; log in again when needed.
  if (login && !(await ctx.request.get(`${barkleysUrl()}/api/auth/me`)).ok()) {
    await ctx.request.post(`${barkleysUrl()}/api/auth/login`, { data: { login, password: 'Barkleys123!' } });
  }
  return ctx;
}

export async function evaluateLocator(source: string, path: string, login: string) {
  if (!/^\/[\w\-/?=&.]*$/.test(path)) throw new ParseError('Neplatná stránka.');
  const calls = parseLocator(source);
  const ctx = await contextFor(login);
  const page = await ctx.newPage();
  try {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const loc = build(page, calls);
    const count = await loc.count();
    const texts = (await loc.allInnerTexts()).slice(0, 5).map((t) => t.trim().slice(0, 60));
    await loc.evaluateAll((els) => els.forEach((e) => {
      (e as HTMLElement).style.outline = '4px solid #ff3d7f';
      (e as HTMLElement).style.outlineOffset = '2px';
    }));
    if (count > 0) await loc.first().scrollIntoViewIfNeeded();
    const image = (await page.screenshot()).toString('base64');
    return { count, texts, image };
  } finally {
    await page.close();
  }
}

export async function closeLab() {
  for (const c of contexts.values()) await c.close().catch(() => {});
  contexts.clear();
  await browser?.close().catch(() => {});
  browser = null;
}
