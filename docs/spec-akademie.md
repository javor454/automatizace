# Specifikace: Akademie

> ⚠️ **Spoilery.** Obsahuje kritéria ověřování misí a sabotáže. AI v režimu tutora tento soubor
> nečte (viz `AGENTS.md`).

Akademie je lokální webová aplikace, **jediné rozhraní**, přes které se studentka učí. Provede ji
nastavením prostředí, lekcemi a misemi. Sama ověřuje splnění misí, odhaluje chycené bugy a motivuje
gamifikací. Studentka nečte README ani kód. Všechno, co potřebuje vědět, jí řekne Akademie nebo Žofré.

Osnova (fáze, lekce, mise) je v `docs/PLAN.md`. Testovaná aplikace je v `docs/spec-app.md`.
Každý požadavek má ID (`AK-…`). Implementace je hotová, až když jsou ověřená všechna kritéria (kap. 14).

---

## 1. Principy

1. **Žádná slepá ulička.** Na každé obrazovce je jasné, co udělat dál („Další krok“).
2. **Malé kroky a častý úspěch.** Lekce ≤ 45 min, po každé lekci něco zezelená, cinkne nebo se odemkne.
3. **Nejdřív ručně, pak automaticky.** Mise navazují na manuální testování.
4. **Vizuálně.** Každý nový pojem má obrázek, animaci nebo interaktivní prvek.
5. **Bez tlaku.** Žádné termíny ani tresty. Čas je ukazatel úspěchu, ne povinnost.
6. **Ověřitelnost.** Splnění mise hodnotí Akademie automaticky a stejně pokaždé.

## 2. Technické požadavky

| ID | Požadavek |
|---|---|
| AK-TECH-01 | Node.js LTS (≥ 22), React + Vite frontend, Node backend v jednom procesu, port `4000` (`AKADEMIE_PORT`). Bez nativních závislostí. |
| AK-TECH-02 | `npm start` z kořene spustí Akademii a ta spustí Barkleys (app + Sign) jako podřízené procesy. Po startu se otevře prohlížeč na `http://localhost:4000`. |
| AK-TECH-03 | `npm run setup:mac` vytvoří na ploše `Akademie.command`. Dvojklik otevře Terminál, spustí `npm start` a otevře prohlížeč. Tohle je jediný způsob, jakým studentka Akademii spouští. Okno terminálu ukazuje česky „Akademie běží. Toto okno nezavírej. 🐾“. |
| AK-TECH-04 | Všechna aktiva (fonty, ilustrace, zvuky) jsou lokální. Síť mimo `localhost` používá jen `api.github.com` a GitHub Pages (fáze 1 a 9). |
| AK-TECH-05 | UI česky. Kód anglicky. |
| AK-TECH-06 | Stav studentky je v `progress/` v kořeni repa a je commitnutý v jejím forku: `progress/state.json`, `progress/bugs.json` (čte ho Barkleys, viz spec-app AC-BUG-03) a `progress/reports/*.md`. Zápis je atomický (zápis do dočasného souboru + přejmenování). JSON má pole `schemaVersion`. |
| AK-TECH-07 | Konfigurace kurzu `akademie/config.json`: upstream repo `javor454/automatizace` (`git@github.com:javor454/automatizace.git`), PIN Jirkova panelu `4564`, XP tabulka. |
| AK-TECH-08 | Obsah lekcí je v `akademie/content/faze-XX/lekce-YY.mdx` (MDX s frontmatterem a interaktivními komponentami, kap. 5). Přidat nebo upravit lekci jde bez zásahu do kódu enginu. |
| AK-TECH-09 | Nikde se nespouští libovolný kód zadaný v UI (viz AK-W-05). Příkazy (git, Playwright) se spouštějí jen z pevného seznamu s validovanými argumenty. |

## 3. Správa Barkleys a běh testů

| ID | Požadavek |
|---|---|
| AK-RUN-01 | V hlavičce je indikátor „Barkleys: běží 🟢 / neběží 🔴“ s tlačítky „Otevřít Barkleys“, „Restartovat“ a „Resetovat data“. |
| AK-RUN-02 | Když Barkleys spadne, Akademie ho do 5 s automaticky znovu spustí a zobrazí toast. |
| AK-RUN-03 | **Ověřovací běh** (kontrola mise, čmuchání): Akademie zastaví hlavní instanci Barkleys, spustí ověřovací instanci na stejných portech s vlastní DB (`DB_PATH=.data/verify.db`, čerstvý seed), provede testy a pak obnoví hlavní instanci s původní DB. Během běhu ukazuje overlay „Žofré čmuchá… 🐾“ s živým průběhem (SSE). |
| AK-RUN-04 | Testy studentky se spouštějí přes `npx playwright test` s JSON reporterem, jen v Chromiu, s timeoutem 10 min na celý běh. |
| AK-RUN-05 | **Překladač chyb:** výsledek testu se zobrazí lidsky. Zelená/červená, název testu a u chyby česky „co se stalo“ a „kde hledat“. Pokrývá aspoň: timeout při čekání na lokátor, strict mode violation, nesplněný `expect` (očekáváno / skutečnost, včetně upozornění na nezlomitelnou mezeru), chybějící `await`, `ERR_CONNECTION_REFUSED`, syntaktickou chybu TypeScriptu a nenalezený soubor testu. Neznámá chyba → obecné vysvětlení + originál. |
| AK-RUN-06 | U každého výsledku jsou tlačítka „Otevřít trace“ (spustí `npx playwright show-trace`), „Otevřít test ve VS Code“ (`vscode://file/…:řádek`) a „Zeptej se Žofrého“ (AK-ZOF-03). |
| AK-RUN-07 | V kořeni je `playwright.config.ts`: `testDir: 'tests'`, `baseURL: 'http://localhost:3000'`, trace `on-first-retry` lokálně a `retain-on-failure` v Akademii, `webServer` s `reuseExistingServer: true` (CI spustí Barkleys sám). |

## 4. Navigace a obrazovky

| ID | Obrazovka | Požadavek |
|---|---|---|
| AK-UI-01 | **Uvítání** (první spuštění) | Žofré se představí (3–4 bubliny), zeptá se na jméno (do certifikátu a oslovení) a vysvětlí mapu, odznaky a Bugdex. Pak se ukáže mapa. |
| AK-UI-02 | **Mapa** (domovská) | Ilustrovaná mapa výletu (SVG) s 11 destinacemi pro fáze 0–10 a cílem Finále. Stavy: zamčená 🔒 (šedá), aktuální (pulzuje, stojí u ní Žofré), dokončená (barevná + odznak). Klik → přehled fáze. |
| AK-UI-03 | **Přehled fáze** | Název, cíl jednou větou, seznam lekcí s odhadem času a stavem (✓ / aktuální / zamčená) a mise. Tlačítko „Pokračovat“ vede na první nedokončený krok. |
| AK-UI-04 | **Lekce** | Postupně odhalované sekce (výklad → zkus si → shrnutí). Ukazatel postupu v lekci. Tlačítko „Dokončit lekci“ je aktivní až po splnění interaktivních cvičení. |
| AK-UI-05 | **Mise** | Zadání příběhem od Žofrého, cíl, kroky, nápovědy na kliknutí (3 úrovně, stejně jako v `AGENTS.md`), tlačítka „Otevřít složku ve VS Code“ a „Zkontrolovat misi“. Výsledek kontroly je checklist kritérií ✓ / ✗ s lidským vysvětlením. |
| AK-UI-06 | **Bugdex** | Mřížka slotů pro bugy odemčených fází (kap. 8). |
| AK-UI-07 | **Zadání** | Požadavky na Barkleys jako „zadání od produktového vlastníka“ (kap. 9). |
| AK-UI-08 | **Profil** | Jméno, level a titul, XP lišta, odznaky, odtrénované hodiny, týdenní série, statistiky (lekce, mise, testy, bugy) a tlačítko „Certifikát“ (po Finále). |
| AK-UI-09 | **Slovníček** | Všechny pojmy z lekcí: pojem, vysvětlení jednou větou, přirovnání, odkaz na lekci. Pojmy v lekcích jsou podtržené a po najetí ukážou tooltip. |
| AK-UI-10 | **Trénink** (lišta nahoře) | Časovač tréninku, XP, level a ikona Bugdexu s počtem (např. 🐛 3/14). |
| AK-UI-11 | Vzhled | Hravý, ale ne dětský: teplé barvy, zaoblené karty, ilustrace Žofrého. Zřetelně jiný než seriózní Barkleys. Animace respektují `prefers-reduced-motion`. |
| AK-UI-12 | Zvuky | Krátké efekty (dokončení, odznak, chycený bug), přepínač 🔊/🔇, výchozí zapnuto. |

## 5. Interaktivní komponenty (MDX)

| ID | Komponenta | Požadavek |
|---|---|---|
| AK-W-01 | `<Zofre mood="…">` | Bublina se Žofrým. Nálady: `vita`, `vysvetluje`, `premysli`, `varuje`, `slavi`, `unaveny`. Každá nálada má vlastní SVG ilustraci. |
| AK-W-02 | `<Quiz>` | Jedna nebo více správných odpovědí. U každé odpovědi vysvětlení, proč je (ne)správná. Opakování bez postihu. +10 XP za první pokus bez chyby. |
| AK-W-03 | `<Compare>` | Test case (tabulka kroků) vlevo, kód vpravo. Najetí na krok zvýrazní odpovídající řádky kódu a naopak. |
| AK-W-04 | `<Blocks>` | Drag & drop: seřadit řádky kódu do správného pořadí, případně doplnit mezery z nabídky. Okamžitá zpětná vazba u každého bloku. |
| AK-W-05 | `<LocatorLab page="/klienti">` | Vstup pro lokátor (např. `getByRole('button', { name: 'Uložit' })`). Backend ho vyhodnotí v headless Chromiu proti hlavní instanci Barkleys (přihlášené podle parametru `as`) a vrátí počet shod a screenshot se zvýrazněním. **Parser přijímá jen bezpečnou podmnožinu:** `getByRole/Label/Text/Placeholder/TestId/AltText/Title`, řetězení `.filter({hasText})`, `.nth()`, `.first()`, `.last()` a `.getBy…`. Nic jiného se nevykoná. Úkoly typu „najdi lokátor, který vybere přesně 1 prvek: tlačítko Uložit“. |
| AK-W-06 | `<Terminal>` | Simulovaný terminál s virtuálním souborovým systémem (nic se nespouští doopravdy). Podporuje `pwd`, `ls`, `cd`, `clear`, `npm -v`, `node -v`. Úkoly s kontrolou („dostaň se do složky tests“). |
| AK-W-07 | `<CodeExplorer>` | Kód, ve kterém klik na řádek ukáže vysvětlení. Režim úkolu: „klikni na řádek, který ověřuje výsledek“. |
| AK-W-08 | `<ErrorDecoder>` | Skutečná chybová hláška Playwrightu. Úkol: klikni na část, kde je co se čekalo / co přišlo / kde v kódu. |
| AK-W-09 | `<Sort>` | Přetahování položek do kategorií (např. „automatizovat“ / „testovat ručně“). |
| AK-W-10 | `<Steps>` | Návod krok za krokem se screenshoty. Každý krok má „Hotovo ✓“ a volitelně automatickou kontrolu (`check="node-installed"` apod., kap. 6.2). |
| AK-W-11 | `<Animation name="…">` | Předpřipravené animace (SVG/CSS): `auto-waiting` (test čeká, až se prvek objeví), `git-push` (krabičky putují z počítače na GitHub), `test-run` (robot proklikává stránku), `pyramid` (testovací pyramida). Ovládání ▶ / ⏸ / ⟲. |
| AK-W-12 | `<OpenInVSCode path="tests/faze-02">` | Tlačítko, které otevře složku nebo soubor ve VS Code. |
| AK-W-13 | `<Term id="lokator">` | Pojem ze slovníčku s tooltipem (AK-UI-09). |

## 6. Mise a jejich ověřování

### 6.1 Společná pravidla

| ID | Požadavek |
|---|---|
| AK-MIS-01 | Mise má definici v `akademie/content/faze-XX/mise.json`: zadání, nápovědy a seznam **kritérií**. Kritérium má typ (6.2), parametry a lidský popis ✓ / ✗. |
| AK-MIS-02 | Testy mise se spouštějí ve fázi s **vypnutými všemi bugy** (override přes `/__control/bugs`). Neprojdou kvůli bugu, jen kvůli chybě v testu. Bugy řeší čmuchání (kap. 7), které se po úspěšné kontrole mise spustí automaticky nad testy mise. |
| AK-MIS-03 | Výsledek kontroly je deterministický: stejné soubory → stejný výsledek. |
| AK-MIS-04 | Splněná mise: konfety, XP, odznak (je-li to poslední mise fáze), odemknutí další fáze a výzva „Ulož postup: commit a push“ s odkazem na postup z lekce 1.4. |
| AK-MIS-05 | Při neúspěchu se zobrazí jen nesplněná kritéria s nápovědou, nikdy kód řešení. |

### 6.2 Typy kritérií

| ID | Typ | Ověření |
|---|---|---|
| AK-CRIT-01 | `form` | Formulář v Akademii je kompletně vyplněný podle pravidel (min. počty položek a povinná pole). |
| AK-CRIT-02 | `system` | Kontrola prostředí: `node-installed`, `vscode-cli`, `claude-code-extension` (`code --list-extensions`), `github-user-exists` (GitHub API), `origin-is-fork` (GitHub API: `fork == true` a `parent` = upstream z configu), `pushed-commit` (`git fetch` + `origin/main` má ≥ 1 commit navíc oproti `upstream/main`), `actions-green` (poslední run workflow na `main` = `success`), `pages-report-online` (URL vrací 200). |
| AK-CRIT-03 | `tests-pass` | Testy ve složce projdou (min. počet testů, volitelně `--repeat-each=N` kvůli nestabilitě). |
| AK-CRIT-04 | `sabotage` | Se zapnutou sabotáží `Pxx` (kap. 6.4) aspoň jeden test ze složky **selže**. Dokazuje, že test opravdu ověřuje danou věc. |
| AK-CRIT-05 | `static` | Statická analýza přes TypeScript compiler API: použité/zakázané API (např. `getByRole`, `frameLocator`, `page.route`, `waitForTimeout` zakázané), min. počet `expect` na test, CSS/XPath v `locator()` zakázané, existence tříd ve `tests/pages/`, importy, komentáře u řádků s `await`. |
| AK-CRIT-06 | `parametrized` | JSON report obsahuje ≥ N testů se stejným umístěním ve zdrojáku (= vygenerované cyklem). |
| AK-CRIT-07 | `files` | Existence souborů (např. snapshoty `*-snapshots/*.png`). |

### 6.3 Katalog misí

| Mise | Složka | Kritéria |
|---|---|---|
| **M0** Ruční průzkum | — | `form`: ≥ 3 test casy pro přihlášení (název, ≥ 2 kroky, očekávaný výsledek) + ≥ 1 hlášení bugu (kap. 8.3). |
| **M1** Dílna | `tests/faze-01` | `system`: claude-code-extension, pushed-commit · `tests-pass`: ukázkový test (dodává Akademie) projde. |
| **M2** Režisérka | `tests/faze-02` | `tests-pass` ≥ 2 · `sabotage` P01 (login nefunguje), P02 (založení klienta vrací 500). |
| **M3** Luštitelka | `tests/faze-03` | `tests-pass` ≥ 1 · `static`: ≥ 80 % řádků s `await` má komentář · `sabotage` P02. |
| **M4** Stopařka | `tests/faze-04` | `tests-pass` ≥ 2 · `static`: ≥ 3 různé `getBy*`, použité `filter` nebo `nth`, žádné CSS/XPath · `sabotage` P03 (hledání vrací všechny klienty), P04 („Pokračovat“ v kroku 1 průvodce nic neudělá). |
| **M5** Strážkyně | `tests/faze-05` | `tests-pass` ≥ 5 · `static`: každý test má ≥ 1 `expect` · `sabotage` P05 (vypnutá validace e-mailu), P06 (vypnutá kontrola povinných polí), P07 (vypnutá validace RČ úplně). |
| **M6** Detektivka | `tests/faze-06` | Tlačítko „Připravit případy“ zkopíruje 5 rozbitých testů (špatný lokátor, chybějící `await`, `waitForTimeout` + latence, text s nezlomitelnou mezerou, strict mode violation). `tests-pass` s `--repeat-each=3` · `static`: žádné `waitForTimeout`, počet `expect` v každém souboru ≥ originál · `sabotage` P08–P12 (jedna na případ, aby se test nedal „opravit“ smazáním ověření). |
| **M7** Architektka | `tests/faze-07`, `tests/pages` | `tests-pass` ≥ 6 · `static`: ≥ 3 exportované třídy v `tests/pages/` a importované v testech, `test.describe`, `beforeEach` · `parametrized` ≥ 3 · `sabotage` P13 (úrok spořicího účtu vždy 0), P14 („Uložit jako koncept“ nic neuloží). |
| **M8** Elitní trenérka | `tests/faze-08` | Dílčí mise po lekcích. 8.1: `static` storageState · `sabotage` P15 (admin vidí Klienty). 8.2: `static` frameLocator · `sabotage` P16 (Sign nepošle zprávu rodiči). 8.3: `static` page.route · `sabotage` P17 (offline hláška má jiný text). 8.4: `static` waitForEvent('download') · `sabotage` P18 (dokument vrací 404). 8.5: `static` fixture `request` · `sabotage` P19 (API detail klienta vrací prázdný e-mail). 8.6: `files` snapshot + `tests-pass` → **aktivuje B21** a ukáže zprávu „Vývojáři nasadili novou verzi. Pusť testy!“. Závěrečná E2E: `tests-pass` · `sabotage` P20 (schválení nezmění stav). |
| **M9** Profesionálka | — | `system`: actions-green, pages-report-online · `static`: `.github/workflows/*.yml` existuje · README forku obsahuje odkaz na report a badge workflow. |
| **M10** Krotitelka AI | `tests/faze-10` | Zapne `features.notes`. 10.2: Akademie dodá „AI-vygenerovaný“ test se 3 chybami (chybí `expect`, `waitForTimeout`, CSS selektor) → `static` všechny opravené + `tests-pass`. 10.3: `tests-pass` ≥ 3 na poznámky · `sabotage` P21 (poznámka se neuloží), P22 (jde smazat cizí poznámku). |

### 6.4 Sabotáže (rozšíření spec-app)

| ID | Požadavek |
|---|---|
| AK-SAB-01 | Sabotáže `P01`–`P22` fungují jako bugy (spec-app AC-BUG-01, 05, 06), ale zapínají se **jen** přes `PUT /__control/bugs` (`{"active":[], "sabotage":["P05"]}`), nikdy ze souboru. |
| AK-SAB-02 | Každá sabotáž je hrubá a jednoznačná. Každý rozumný test dané oblasti ji odhalí. |
| AK-SAB-03 | Studentka o sabotážích neví. V UI se jim říká „zkouška odolnosti tvých testů“ a ✗ zní např. „Tvoje testy si nevšimly, že přestala fungovat validace e-mailu. Přidej ověření hlášky.“ |

Katalog sabotáží (implementace v Barkleys, spec-app AC-BUG-08):

| ID | Mise | Sabotáž |
|---|---|---|
| P01 | M2 | Přihlášení selže i se správným heslem. |
| P02 | M2, M3 | Založení klienta vrací 500. |
| P03 | M4 | Hledání klientů vrací všechny klienty. |
| P04 | M4 | „Pokračovat“ v kroku 1 průvodce nic neudělá (ověření klienta vrací 500). |
| P05 | M5 | Vypnutá validace e-mailu. |
| P06 | M5 | Vypnutá kontrola povinných polí. |
| P07 | M5 | Vypnutá validace RČ (formát i kontrolní součet). |
| P08 | M6 případ 1 | Pozdrav v hlavičce zní „Dobrý den, uživateli“. |
| P09 | M6 případ 2 | Toast po založení klienta je jen „Uloženo.“ |
| P10 | M6 případ 3 | Seznam klientů je prázdný. |
| P11 | M6 případ 4 | Úrok spořicího účtu je o 1 Kč vyšší. |
| P12 | M6 případ 5 | „Schválit“ schválí nejstarší čekající objednávku místo vybrané. |
| P13 | M7 | Úrok spořicího účtu je vždy 0. |
| P14 | M7 | „Uložit jako koncept“ nic neuloží. |
| P15 | M8.1 | Admin vidí klienty a objednávky. |
| P16 | M8.2 | Podpisová komponenta nepošle zprávu rodiči. |
| P17 | M8.3 | Hláška při nedostupném tabletu je jen „Chyba.“ |
| P18 | M8.4 | Stažení smlouvy vrací 404. |
| P19 | M8.5 | API detail klienta vrací prázdný e-mail. |
| P20 | M8 E2E | Schválení nezmění stav objednávky. |
| P21 | M10 | Poznámka se neuloží. |
| P22 | M10 | Jde smazat cizí poznámku. |

## 7. Čmuchání (odhalování bugů)

Tlačítko **„Pustit Žofrého čmuchat 🐾“** na mapě a v Bugdexu, automaticky i po úspěšné kontrole mise.

| ID | Požadavek |
|---|---|
| AK-SNIFF-01 | Krok 1: spustí všechny testy studentky s aktivními bugy podle `progress/bugs.json`. |
| AK-SNIFF-02 | Krok 2: pro každý padající test ho spustí znovu se všemi bugy vypnutými. Když spadne i tak, je test rozbitý: zobrazí se v překladači chyb a nic se nechytá. |
| AK-SNIFF-03 | Krok 3: když s vypnutými bugy projde, zjistí se konkrétní bug: test se spustí s každým aktivním bugem zvlášť zapnutým. Bug `Bxx`, se kterým test selže, je **chycený** tímto testem. |
| AK-SNIFF-04 | Chycení: animace (Žofré skočí, bug skončí ve sklenici 🫙), +100 XP a zápis do Bugdexu (název testu, datum). Pak zpráva „Vývojáři Barkleys bug opravili díky tvému testu!“ a `Bxx` zmizí z `active` v `progress/bugs.json`. Při dalším běhu je test zelený. |
| AK-SNIFF-05 | Když bug chytí starý test (z dřívější fáze), zobrazí se navíc odznak **„Regrese!“** (jednorázový) s vysvětlením, proč jsou staré testy cenné. |
| AK-SNIFF-06 | Shrnutí běhu: počet testů, zelené / rozbité / chytily bug. |

## 8. Bugdex

| ID | Požadavek |
|---|---|
| AK-DEX-01 | Slot pro každý bug, jehož fáze je odemčená. Bugy zamčených fází jsou v UI úplně skryté (počet celkem se neukazuje). |
| AK-DEX-02 | Stavy slotu: **silueta** (aktivní, nechycený: „?“, oblast a jednovětá navigace z tabulky AK-DEX-05), **stopa 🐾** (hlášení k oblasti existuje, nechycený), **chycený 🏆** (barevná karta: název bugu, popis, test, který ho chytil, datum). |
| AK-DEX-03 | Hlášení bugu (formulář): oblast (výběr ze slotů se siluetou), název, kroky, očekávaný výsledek, skutečný výsledek a závažnost. Uloží se jako `progress/reports/YYYY-MM-DD-nazev.md`. Hlášení se **neověřují** (je to trénink psaní bug reportů a portfolio), dávají +10 XP a slot přepnou na stopu. |
| AK-DEX-04 | Na kartě chyceného bugu je odkaz na související hlášení, pokud v dané oblasti existuje. |
| AK-DEX-05 | Navigace siluet nesmí prozradit bug. Smí říct jen oblast („Něco nesedí při přihlašování.“). Texty pro B01–B22 jsou v `akademie/content/bugdex.json`. |

## 9. Zadání (požadavky na Barkleys)

| ID | Požadavek |
|---|---|
| AK-REQ-01 | Lidsky psané požadavky: Přihlášení, Role a oprávnění, Klienti (seznam, hledání, založení, validace, detail), Produkty (úrok, limity, schvalování), Objednávky a stavy, Podpis, Smlouvy, Uživatelé, API a Poznámky (od fáze 10). |
| AK-REQ-02 | Obsahově odpovídá spec-app. Každé AC porušené některým bugem má v Zadání odpovídající větu, aby šel bug poznat jen podle Zadání. |
| AK-REQ-03 | Zadání neobsahuje katalog bugů ani zmínky o bugech. |
| AK-REQ-04 | Sekce se odemykají s fázemi (Poznámky až ve fázi 10, API ve fázi 8). Ostatní jsou viditelné od fáze 0. |
| AK-REQ-05 | Každý požadavek má krátké ID (např. `Z-KLI-04`), aby se na něj dalo odkázat v hlášení bugu. |

## 10. Gamifikace

| ID | Požadavek |
|---|---|
| AK-GAM-01 | **XP:** lekce 20, quiz bez chyby +10, mise 50 (fáze 0–4), 75 (5–7), 100 (8–10), hlášení 10, chycený bug 100, odznak fáze 150, odznak Regrese 50. Hodnoty jsou v `akademie/config.json`. |
| AK-GAM-02 | **Levely a tituly** (prahy XP): 1 Štěňátko (0), 2 Čmuchálek (150), 3 Stopařka (400), 4 Hlídačka (800), 5 Detektivka (1300), 6 Lovkyně bugů (2000), 7 Mistryně testů (2900), 8 Senior QA jako Žofré (4000). Postup na nový level má celoobrazovkovou oslavu. |
| AK-GAM-03 | **Odznaky fází** podle PLAN.md (Zvědavý čumák … Krotitelka AI). Každý má vlastní SVG. Odznak Regrese je navíc. |
| AK-GAM-04 | **Trénink:** tlačítko „Začít trénink“ spustí časovač. Aktivita = interakce v Akademii, změna souboru v `tests/` nebo běh testu. Po 20 min bez aktivity se trénink sám ukončí k času poslední aktivity. Při otevření Akademie nabídne Žofré „Jdeme trénovat?“. |
| AK-GAM-05 | **Odtrénovaný čas:** součet tréninků celkem a za tento týden. Milníky 1, 5, 10, 20 a 35 hodin s oslavou. |
| AK-GAM-06 | **Denní série 🔥:** počet dní v řadě s aspoň jedním tréninkem ≥ 15 min. Nejdelší série se ukládá jako rekord. Přerušení se neoznačuje negativně: „Vítej zpátky! Začínáme novou sérii. Tvůj rekord je {n} dní.“ |
| AK-GAM-07 | Žádné negativní mechaniky: žádné ztráty XP, žádné termíny, žádné „prohrála jsi“. |

## 11. Žofré

| ID | Požadavek |
|---|---|
| AK-ZOF-01 | Žofré je vždy vidět (roh obrazovky) a reaguje náladou na události: úspěch → `slavi`, chyba testu → `premysli`, dlouhá nečinnost → `unaveny`. |
| AK-ZOF-02 | Kontextové rady: na každé obrazovce má jednu krátkou radu, co dál. |
| AK-ZOF-03 | „Zeptej se Žofrého“: zkopíruje do schránky připravený prompt pro Claude Code s kontextem (fáze, lekce nebo mise, soubor, přeložená chyba) a zobrazí návod „Otevři Claude Code ve VS Code a vlož (⌘V)“. Prompt nikdy neobsahuje informace o bugech, sabotážích ani řešení. |
| AK-ZOF-04 | Texty Žofrého: laskavý, trpělivý, s jemným humorem (brýle, kolena, čmuchání). Nejvýš jedna psí poznámka na bublinu. |

## 12. Fáze 1: nastavení prostředí v Akademii

| ID | Požadavek |
|---|---|
| AK-SET-01 | Výchozí stav (zajistí Jirka): GitHub účet studentky (přihlášení přes Google), její fork, Node, VS Code s příkazem `code` v PATH a rozšířením Playwright, klon **jejího forku** s remote `upstream` na Jirkovo repo, git identita (`user.name`, noreply `user.email`), `npm install`, `npm run setup:mac`. |
| AK-SET-02 | Lekce 1.3 vysvětlí GitHub, repo a fork na jejím již připraveném forku: odkaz na fork, prohlídka a nastavení profilu. Žádné zakládání účtu ani forku v Akademii. |
| AK-SET-03 | Akademie zjistí GitHub uživatele studentky z remote `origin` (vlastník forku) a použije ho pro odkaz na fork, certifikát a kontroly fáze 9. |
| AK-SET-04 | Lekce 1.4 provede prvním commitem a pushem **přes panel Source Control ve VS Code** (screenshoty) včetně přihlášení VS Code ke GitHubu. |
| AK-SET-05 | Lekce 1.5 provede instalací rozšíření Claude Code a přihlášením. Obsahuje ukázkový rozhovor se Žofrým a vysvětlení, proč Žofré neřekne řešení hned. |
| AK-SET-06 | Akademie dodá `tests/faze-01/ukazka.spec.ts` (přihlášení poradce + ověření pozdravu) a v lekci 1.6 provede spuštěním přes panel Testing ve VS Code. |

## 13. Jirkův panel `/jirka`

| ID | Požadavek |
|---|---|
| AK-ADM-01 | Chráněno PINem z configu. Odkaz na panel v UI není. |
| AK-ADM-02 | Umožní: odemknout nebo zamknout fázi, přidat XP, přepnout bugy a features, resetovat postup (s potvrzením a zálohou do `progress/backup-*.json`) a spustit self-test (kap. 14). |
| AK-ADM-03 | Přehled pro Jirku: kde studentka je, kolik trénovala, poslední chyby. Slouží k tomu, aby věděl, kdy pomoct. |

## 14. Finále a certifikát

| ID | Požadavek |
|---|---|
| AK-FIN-01 | Po M10 se odemkne Finále: animace příjezdu do cíle a předání certifikátu Žofrým. |
| AK-FIN-02 | Certifikát (HTML + export do PDF): jméno, datum, odtrénované hodiny, odznaky, počet chycených bugů, počet testů, odkaz na portfolio (fork + report) a „podpis“ Žofrého (tlapka). |

## 15. Obsah

| ID | Požadavek |
|---|---|
| AK-CNT-01 | Existuje každá lekce a mise z `docs/PLAN.md` (fáze 0–10). |
| AK-CNT-02 | Každá lekce má: odhad času (≤ 45 min), ≥ 1 vizuální prvek (ilustrace, animace nebo `Compare`), ≥ 1 interaktivní cvičení, ≥ 1 bublinu Žofrého, shrnutí „Co už umíš“ a nové pojmy ve Slovníčku. |
| AK-CNT-03 | Texty: česky, tykání, krátké věty, žádný nevysvětlený žargon, přirovnání z jejího světa (hry, Pokémoni, psi, cestování, gastro). Žádné chráněné postavy ani loga třetích stran. |
| AK-CNT-04 | Lekce navazují na manuální testování („tohle je jako krok v test casu“). |
| AK-CNT-05 | Interaktivní prvky podle lekcí: 0.1 `Compare`, 0.2 `Sort` + `pyramid`, 1.2 `Terminal`, 1.4 `git-push`, 2.x `Steps` + `test-run`, 3.x `Blocks` + `CodeExplorer`, 4.x `LocatorLab`, 5.x `auto-waiting` + `Quiz`, 6.x `ErrorDecoder`, 7.x `Blocks`, 8.x `Steps` + `CodeExplorer`, 9.x `Steps`, 10.x `CodeExplorer` + `Quiz`. |

## 16. Ověření implementace

| ID | Požadavek |
|---|---|
| AK-VER-01 | Ověřovací Playwright sada v `akademie/verification/` pokrývá každé `AK-*` aspoň jedním testem. Název testu začíná ID kritéria. |
| AK-VER-02 | **Referenční řešení** všech misí v `akademie/verification/solutions/faze-XX/`. Simulovaná studentka (test) projde celý kurz od uvítání po certifikát: řešení zkopíruje do `tests/`, spustí kontroly misí a ověří, že všechny projdou. Systémová kritéria s GitHubem se mockují. |
| AK-VER-03 | **Negativní řešení:** pro každou misi aspoň jedno vadné řešení (bez `expect`, s `waitForTimeout`, s CSS selektorem, test neodhalí sabotáž), které kontrola správně odmítne s odpovídající hláškou. |
| AK-VER-04 | **Čmuchání end-to-end:** referenční testy pro B01–B22 projdou čmucháním a každý chytí právě svůj bug. B21 se aktivuje až po misi 8.6. Po chycení je bug v `bugs.json` vypnutý. |
| AK-VER-05 | Každá sabotáž P01–P22 je implementovaná v Barkleys a referenční řešení příslušné mise ji odhalí. |
| AK-VER-06 | Kontrola obsahu: skript projde `akademie/content/` a ověří AK-CNT-01, 02 a 05 (existence lekcí, povinné prvky, odhady času). |
| AK-VER-07 | Prompt „Zeptej se Žofrého“ a texty Bugdexu neobsahují ID bugů, sabotáží ani slova z popisů bugů v katalogu (automatická kontrola). |
| AK-VER-08 | `npm run verify` (z kořene) spustí ověření Barkleys (spec-app AC-VER-05) i Akademie a vypíše souhrnnou tabulku AC → splněno / nesplněno. Skončí kódem 0, jen když je všechno OK. |
