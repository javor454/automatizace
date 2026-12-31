# Jak psát obsah Akademie

> ⚠️ Spoilery. Studentka tento adresář nečte. AI v režimu tutora ho nečte také (`AGENTS.md`).

## Struktura

| Soubor | Obsah |
|---|---|
| `phases.json` | fáze, lekce (id, název, minuty), odznak, mise. Zdroj pravdy pro seznam lekcí. |
| `faze-XX/lekce-YY.mdx` | lekce (MDX). `0.1` → `faze-00/lekce-01.mdx`, `10.3` → `faze-10/lekce-03.mdx`. |
| `faze-XX/mise.json` | definice mise a kritérií (spec-akademie kap. 6). |
| `faze-XX/slovnicek.json` | nové pojmy fáze. `scripts/merge-glossary.mjs` je slije do `slovnicek.json`. |
| `zadani.json` | požadavky na Barkleys (bez bugů). |
| `bugdex.json` | katalog bugů pro Bugdex (spoilery). |
| `img/*.png` | screenshoty, v MDX přes `<Shot src="nazev-bez-pripony" />`. |

Kontrola: `node akademie/scripts/lint-content.mjs` (AK-CNT-01/02/05 a spoilery).

## Kostra lekce

Vzorem je `faze-00/lekce-01.mdx`.

```mdx
export const meta = { sections: 3 }

export const ukazka = `
import { test, expect } from '@playwright/test';
...
`

<Section n={1} title="Výklad: …">
…
</Section>

<Section n={2} title="Zkus si: …">
…
</Section>

<Section n={3} title="Shrnutí">
<Summary>
- …
</Summary>
</Section>
```

- **Sekce:** `meta.sections` musí sedět s počtem `<Section>`. Sekce se odkrývají postupně. Obvyklé pořadí je Výklad → Zkus si (případně druhý výklad) → Shrnutí. 3–5 sekcí.
- **Povinné v každé lekci (AK-CNT-02):** aspoň 1 vizuál (`<Compare>`, `<Animation>` nebo `<Shot>`), aspoň 1 interaktivní cvičení, aspoň 1 `<Zofre>`, `<Summary>` („Co už umíš“) a nové pojmy přes `<Term>`.
- **Kód:** vždy jako `export const nazev = \`…\`` nahoře a pak `code={nazev}`. MDX jinak ořeže odsazení. Uvnitř template literálu nepoužívej `${…}`, zpětné apostrofy escapuj `\``.
- **MDX pozor:** v běžném textu nepiš holé `{`, `}` ani `<`. Kód v textu dávej do `` `backticků` ``. Kolem markdownu uvnitř komponent nech prázdné řádky.

## Komponenty

| Komponenta | Props | Poznámka |
|---|---|---|
| `<Zofre mood="…">text</Zofre>` | `vita`, `vysvetluje`, `premysli`, `varuje`, `slavi`, `unaveny` | bublina se Žofrým, max. jedna psí poznámka |
| `<Term id="lokator">lokátor</Term>` | id ze slovníčku | tooltip; každé nové id přidej do `faze-XX/slovnicek.json` |
| `<Compare steps={[{ text, lines: [4] }]} code={x} />` | | test case vlevo, kód vpravo, propojené zvýraznění |
| `<Animation name="…" />` | `auto-waiting`, `git-push`, `test-run`, `pyramid`, `dilna` | |
| `<Shot src="barkleys-login" alt="…" caption="…" />` | screenshoty v `img/` | |
| `<Quiz id="1" question="…" options={[{ text, correct: true, why }]} />` | | víc správných = vybrat všechny |
| `<Blocks id="1" task="…" lines={['řádek 1', 'řádek 2']} />` | řádky ve **správném** pořadí, zamíchá se samo | |
| `<Sort id="1" categories={['A', 'B']} items={[{ text, category: 'A' }]} />` | | |
| `<CodeExplorer id="1" code={x} notes={{ 3: 'vysvětlení' }} task={{ prompt, answer: 5, hint }} />` | `task` je volitelný (bez něj jen prohlížení) | |
| `<ErrorDecoder id="1" error={x} tasks={[{ prompt, line: 2, explain }]} />` | čísla řádků od 1 | |
| `<LocatorLab id="1" page="/klienti" as="poradce" task="…" expectCount={1} expectText="Uložit" />` | lokátor musí najít přesně `expectCount` prvků | podporuje jen `getByRole/Label/Text/Placeholder/TestId/AltText/Title`, `.filter({ hasText })`, `.nth()`, `.first()`, `.last()` |
| `<Terminal id="1" tasks={[{ prompt, cwd: '~/automatizace' }, { prompt, command: 'ls' }]} />` | `cwd` relativně k `~` = `/Users/ty` | virtuální FS: `~/automatizace/{app,akademie,docs,tests/faze-01,tests/faze-02}`, `~/Desktop` |
| `<Steps id="1"><Step title="…" check="claude-code-extension">obsah</Step></Steps>` | `check` je volitelný: `node-installed`, `vscode-cli`, `claude-code-extension`, `github-user-exists`, `origin-is-fork`, `pushed-commit`, `workflow-file`, `actions-green`, `pages-report-online`, `readme-portfolio` | bez `check` se krok odklikne |
| `<SystemCheck id="1" check="…" label="Zkontrolovat" />` | | |
| `<GithubSetup id="1" />` | | účet, fork, přepnutí na fork (jen lekce 1.3) |
| `<OpenInVSCode path="tests/faze-02" />` | cesta od kořene repa | |
| `<Tip>`, `<Warning>`, `<Summary>` | | rámečky |

Id cvičení musí být v rámci lekce unikátní.

## Tón

- Česky, tykání, studentka (ženský rod: „zvládla jsi“). Krátké věty a krátké odstavce.
- S macOS nemá zkušenosti: žádné přirovnání k Finderu a jiným aplikacím Macu, klávesové zkratky piš jako **⌘ + S** a odkazuj na tip „Klávesy na Macu“ v lekci 1.1.
- GitHub účet a fork jí připravil Jirka (přihlášení přes Google). V lekcích je nezakládej.
- Žádný nevysvětlený žargon. Nový pojem = `<Term>` + přirovnání z jejího světa (hry, Pokémoni, psi, cestování, gastro). Žádné chráněné postavy ani loga.
- Navazuj na manuální testování („tohle je jako krok 3 ve tvém test casu“).
- Nepředbíhej osnovu (`docs/PLAN.md`).
- **Nikdy nezmiňuj schované bugy** (B01–B22, jejich názvy ani to, kde jsou). Smíš ukazovat správné chování podle `zadani.json`.

## Fakta o Barkleys (musí sedět)

- URL v testech relativní: `page.goto('/prihlaseni')` (baseURL je v configu). Stránky: `/prihlaseni`, `/prehled`, `/klienti`, `/klienti/novy`, `/klienti/:id`, `/objednavky`, `/objednavky/nova`, `/objednavky/nova?klient=1`, `/objednavky/:id`, `/schvalovani`, `/uzivatele`.
- Účty (heslo `Barkleys123!`): `poradce` (Petra Poradcová, Praha), `poradce.brno`, `manazer` (Marie Manažerová, Praha), `manazer.brno`, `admin`, `blokovany`.
- Přihlášení: `getByLabel('Uživatelské jméno')`, `getByLabel('Heslo')`, `getByRole('button', { name: 'Přihlásit se' })`, pozdrav `getByText('Dobrý den, Petra')`, `getByRole('button', { name: 'Odhlásit se' })`.
- Menu: odkazy `Přehled`, `Klienti`, `Objednávky`, `Ke schválení` (manažer), `Uživatelé` (admin). Pozor: `getByRole('link', { name: 'Klienti' })` najde i dlaždici „Moji klienti“, proto použij `{ exact: true }`.
- Přehled: dlaždice `data-testid="dashboard-tile-my-clients"` (také `drafts`, `completed-month`, `pending-approval`), text „Dnes je …“, tlačítka `Nový klient` a `Nová objednávka`.
- Klienti: hledání `getByLabel('Hledat klienta')` + tlačítko `Hledat` nebo Enter. Řádky `getByTestId('client-row')`. Příjmení je odkaz na detail. Stránkování: `Předchozí`, `Další`, `Stránka 2`, text „Zobrazeno 1–10 z 27“. Praha má 27 klientů, první stránka začíná: Benešová, Čermák, Černý, Doležal, Dvořáková…
- Formulář klienta: labely `Jméno`, `Příjmení`, `Rodné číslo`, `E-mail`, `Telefon`, `Ulice a č. p.`, `Město`, `PSČ`, tlačítko `Uložit`. Hlášky podle `zadani.json`. Úspěch: toast (`getByRole('status')`) „Klient {Jméno} {Příjmení} byl založen.“
  - `getByLabel('Jméno')` najde i „Uživatelské jméno“ jen na přihlášení. Ve formuláři klienta je bezpečné `getByLabel('Jméno', { exact: true })`.
  - Platná RČ pro příklady (neexistují v seedu): `925301/1240` (žena 1992), `880405/2301` (muž 1988). Vždy ověř skriptem dělitelnost 11. Existující klientka: Jana Dvořáková `855612/3455`.
- Detail klienta: nadpis jméno, tlačítka `Upravit`, `Nová objednávka`, `Deaktivovat`. Záložky (`role="tab"`) `Údaje`, `Objednávky`, `Dokumenty`, od fáze 10 `Poznámky`.
- Objednávka: kroky „1 Klient · 2 Produkt · 3 Souhrn · 4 Podpis“, tlačítka `Pokračovat`, `Zpět`, `Uložit jako koncept`. Produkty jsou radio: `Běžný účet` (select `Měna`, checkbox `Debetní karta`), `Spořicí účet` (`Počáteční vklad (Kč)`, výsledek `getByLabel('Očekávaný roční úrok')`), `Kreditní karta` (`Úvěrový limit (Kč)`, `Čistý měsíční příjem (Kč)`). Souhrn: checkbox `Klient souhlasí s obchodními podmínkami`.
- Podpis: `page.frameLocator('iframe[title="Podpisový tablet"]')`, uvnitř tlačítko `Připojit tablet`, plátno `getByLabel('Plocha pro podpis')`, `Smazat`, `Potvrdit podpis`. Rodič pak ukáže „Dokument byl podepsán.“ a `Dokončit objednávku`. Status tabletu je na `http://localhost:3001/api/tablet/status` (mockuje se přes `page.route('**/api/tablet/status', …)`).
- Stav objednávky: `getByTestId('order-status')`. Smlouva: odkaz `Stáhnout smlouvu` v detailu objednávky, soubor `smlouva-OBJ-RRRR-NNNNNN.pdf`.
- Schvalování (`manazer`): tabulka, v řádku tlačítka `Schválit`, `Zamítnout`. Filtrování řádku: `page.getByRole('row').filter({ hasText: 'Jan Novák' })`.
- Peníze mají nezlomitelnou mezeru (`11 000 Kč`). `toHaveText('11 000 Kč')` projde (normalizuje mezery), `expect(await …textContent()).toBe('11 000 Kč')` ne.
- Latence: seznam klientů a ukládání objednávek odpovídá se zpožděním 0,3–1,2 s. Pevné čekání je proto nespolehlivé.
- Reset dat: `await page.request.post('/api/test/reset')`.
- API: `POST /api/auth/login` `{ login, password }`, `GET /api/clients?q=`, `POST /api/clients`, `GET /api/clients/:id`, `GET /api/orders/:id`.

## Návaznost na mise

Lekce musí studentku připravit na misi své fáze (`faze-XX/mise.json`): složky, co se ověřuje a jaké nástroje. Poslední lekce fáze má odkázat na misi („Teď tě čeká mise…“).

## Prostředí studentky

- VS Code s rozšířením **Playwright Test for VSCode**: panel Testing (ikona baňky), ▶ u testu, `Record new`, `Record at cursor`, `Pick locator`, `Show browser`, `Show trace viewer`. Terminál: `npx playwright test`, `npx playwright test --ui`, `npx playwright show-report`, `npx playwright test --update-snapshots`.
- Claude Code ve VS Code = Žofré.
- Akademie spouští Barkleys sama (hlavička „Barkleys: běží 🟢“).
