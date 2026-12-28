// Translates Playwright/TypeScript errors into plain Czech (AK-RUN-05).
export type Translation = { kind: string; what: string; where: string; original: string };

type Rule = { kind: string; test: RegExp; what: (m: RegExpMatchArray, msg: string) => string; where: string };

const NBSP_HINT = 'Pozor: částky v Barkleys používají nezlomitelnou mezeru („11 000 Kč“). Obyčejná mezera v očekávaném textu pak nesedí. Pomůže regulární výraz s \\s nebo kopie textu přímo z aplikace.';

const RULES: Rule[] = [
  {
    kind: 'strict',
    test: /strict mode violation: (.*?) resolved to (\d+) elements/,
    what: (m) => `Lokátor ${m[1]} našel ${m[2]} prvky místo jednoho. Playwright neví, na který z nich kliknout.`,
    where: 'Zpřesni lokátor: přidej { exact: true }, zúži ho přes .filter({ hasText: … }) nebo hledej uvnitř konkrétního řádku či sekce.',
  },
  {
    kind: 'expect',
    test: /expect\((?:locator|page|received)\)\.(\w+)\(.*?\) failed/s,
    what: (m, msg) => {
      const expected = msg.match(/Expected(?: string| pattern| substring)?:\s*(.*)/)?.[1]?.trim();
      const received = msg.match(/Received(?: string)?:\s*(.*)/)?.[1]?.trim();
      const base = `Ověření ${m[1]} neprošlo.`;
      const detail = expected || received ? ` Čekala jsi ${expected ?? '?'}, ale stránka ukázala ${received ?? 'nic (prvek se neobjevil)'}.` : '';
      const nbsp = /\d \d{3}/.test(expected ?? '') || /Kč|EUR/.test(expected ?? '') ? ` ${NBSP_HINT}` : '';
      return base + detail + nbsp;
    },
    where: 'Pusť test v UI mode nebo otevři trace a podívej se, co bylo na stránce v okamžiku ověření. Je chyba v testu, nebo v aplikaci?',
  },
  {
    kind: 'timeout-locator',
    test: /(?:Timeout|Test timeout) .*?(?:waiting for|exceeded).*?(getBy\w+\([^)]*\)|locator\([^)]*\))?/s,
    what: (m, msg) => {
      const loc = msg.match(/waiting for (.*)/)?.[1]?.trim();
      return loc
        ? `Playwright čekal na ${loc}, ale prvek se na stránce neobjevil.`
        : 'Test běžel moc dlouho a vypršel čas. Nejčastěji čeká na prvek, který na stránce není.';
    },
    where: 'Zkontroluj, jestli je lokátor správně (přesný text, role) a jestli jsi na správné stránce. Pomůže Pick locator ve VS Code.',
  },
  {
    kind: 'connection',
    test: /ERR_CONNECTION_REFUSED|ECONNREFUSED/,
    what: () => 'Test se nedokázal připojit k Barkleys. Aplikace asi neběží.',
    where: 'Podívej se do hlavičky Akademie, jestli Barkleys běží 🟢. Případně klikni na Restartovat.',
  },
  {
    kind: 'missing-await',
    test: /(Target page, context or browser has been closed|has been closed|Promise returned .* not awaited|floating promise)/i,
    what: () => 'Test skončil dřív, než se dokončily některé kroky. Nejčastěji chybí await před akcí.',
    where: 'Projdi řádky s page.… a expect(…) a zkontroluj, že každý začíná slovem await.',
  },
  {
    kind: 'syntax',
    test: /(SyntaxError|Unexpected token|Expected .* but found|TS\d{4}|Transform failed)/,
    what: () => 'V souboru s testem je chyba v zápisu kódu (chybí závorka, uvozovka nebo středník), takže se nedá spustit.',
    where: 'Ve VS Code najdi červeně podtržené místo. Nejčastěji chybí ) nebo } na konci.',
  },
  {
    kind: 'no-tests',
    test: /No tests found/,
    what: () => 'Playwright nenašel žádný test. Soubor asi neexistuje, je ve špatné složce nebo nekončí na .spec.ts.',
    where: 'Zkontroluj název a umístění souboru podle zadání mise.',
  },
];

export function translate(message: string): Translation {
  for (const rule of RULES) {
    const m = message.match(rule.test);
    if (m) return { kind: rule.kind, what: rule.what(m, message), where: rule.where, original: message };
  }
  return {
    kind: 'unknown',
    what: 'Test selhal z důvodu, který neumím přeložit. Originální hláška je níže.',
    where: 'Zkopíruj hlášku a zeptej se Žofrého. Pomůže i trace.',
    original: message,
  };
}
