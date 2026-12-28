# Specifikace: Barkleys (testovaná aplikace)

> ⚠️ **Spoilery.** Obsahuje katalog schovaných bugů. AI v režimu tutora tento soubor nečte
> (viz `AGENTS.md`).

Barkleys je malá bankovní aplikace pro pobočkové poradce. Poradce v ní vede klienty (mini CRM),
zakládá jim objednávky bankovních produktů, klient podepisuje na podpisovém tabletu a manažer
objednávky schvaluje. Doménou připomíná aplikaci, kterou studentka testuje v práci.

Každý požadavek má ID (`AC-…`). Specifikace je zdroj pravdy pro implementaci i pro ověření.
Implementace je hotová, až když jsou ověřená **všechna** akceptační kritéria (kap. 12).

---

## 1. Cíle a ne-cíle

**Cíle**
- Realistická doména (klienti, produkty, podpis, role), ale malý rozsah, aby se dala pochopit za den.
- Navržená pro výuku Playwrightu: přístupné lokátory, deterministické chování, reset dat,
  oddělená podpisová komponenta v iframe a REST API.
- Schované bugy, které se zapínají a vypínají jednotlivě a nezávisle na sobě.

**Ne-cíle**
- Reálná bezpečnost (hesla v seedu jsou veřejná), výkon a škálování.
- Responzivní mobilní verze (cílové rozlišení je desktop ≥ 1280 × 720).
- Napojení na cokoliv mimo `localhost`.

## 2. Technické požadavky

| ID | Požadavek |
|---|---|
| AC-TECH-01 | Běží na macOS s Node.js LTS (≥ 22) bez nativních závislostí (žádná kompilace při `npm install`). |
| AC-TECH-02 | Spuštění jedním příkazem `npm start` z kořene repa. Spustí aplikaci i podpisovou komponentu. Do 10 s od spuštění odpovídá `GET /api/health` → `200 {"status":"ok"}`. |
| AC-TECH-03 | Aplikace na `http://localhost:3000`, podpisová komponenta na `http://localhost:3001` (jiný origin, aby to byl skutečný cross-origin iframe). Porty jdou změnit přes `APP_PORT` a `SIGN_PORT`. |
| AC-TECH-04 | Data v SQLite přes vestavěný `node:sqlite`. Soubor DB je v `.data/` (výchozí `.data/barkleys.db`, jde změnit přes `DB_PATH`) a je v `.gitignore`. Cestu k souboru s bugy jde změnit přes `BUG_STATE_FILE`. |
| AC-TECH-05 | Frontend: React + Vite. Backend servíruje sestavený frontend i API z jednoho procesu. |
| AC-TECH-06 | Žádné síťové požadavky mimo `localhost` (fonty, ikony a knihovny jsou lokální). |
| AC-TECH-07 | Funguje v Chromiu, Firefoxu i WebKitu (Playwright). |
| AC-TECH-08 | UI je kompletně česky. Kód, identifikátory a commit zprávy anglicky. |
| AC-TECH-09 | `npm run reset` (a `POST /api/test/reset`) vrátí DB do výchozího seedu do 2 s. |
| AC-TECH-10 | Spustitelné v GitHub Actions (`ubuntu-latest`) přes `webServer` v Playwright configu. |

## 3. Pravidla pro testovatelnost

| ID | Požadavek |
|---|---|
| AC-TEST-01 | Každé formulářové pole má viditelný `<label>` propojený s inputem (`getByLabel` funguje). |
| AC-TEST-02 | Každé tlačítko a odkaz má přístupný název (`getByRole('button', { name })` funguje). |
| AC-TEST-03 | Tabulky jsou sémantické (`table`, `row`, `columnheader`, `cell`). |
| AC-TEST-04 | Chybové a úspěšné hlášky mají `role="alert"`, případně `role="status"` pro toasty. |
| AC-TEST-05 | `data-testid` mají jen prvky, které rolí ani textem rozumně najít nejdou: dlaždice na přehledu (`dashboard-tile-<klíč>`), řádek klienta (`client-row`) a stav objednávky (`order-status`). Slouží k výuce `getByTestId`. |
| AC-TEST-06 | Žádné náhodné chování kromě řízené latence (AC-TEST-07). Stejné kroky dají stejný výsledek. |
| AC-TEST-07 | Řízená latence API: `GET /api/clients*` a `POST /api/orders*` odpovídají se zpožděním 300–1200 ms (jde vypnout přes `LATENCY=0`). Test s natvrdo daným čekáním je tak občas nestabilní, ale test s auto-waitingem projde vždy. Slouží k výuce ve fázi 6. |
| AC-TEST-08 | Peníze se formátují česky s nezlomitelnou mezerou: `12 345 Kč` (U+00A0), datum jako `d. M. yyyy`. Je to záměr a výukový moment pro `toHaveText`. |

## 4. Uživatelé, role a pobočky

Pobočky: **Praha**, **Brno**.

| ID | Role | Smí |
|---|---|---|
| AC-ROLE-01 | **Poradce** | vidí a edituje klienty **své pobočky**, zakládá klienty a objednávky, vidí objednávky své pobočky |
| AC-ROLE-02 | **Manažer** | totéž co poradce + schvaluje a zamítá objednávky své pobočky (ne vlastní, viz AC-ORD-12) |
| AC-ROLE-03 | **Admin** | spravuje uživatele, **nevidí** klienty ani objednávky (IT role bez přístupu ke klientským datům) |

Seed uživatelů (heslo pro všechny: `Barkleys123!`):

| Login | Jméno | Role | Pobočka | Stav |
|---|---|---|---|---|
| `poradce` | Petra Poradcová | Poradce | Praha | aktivní |
| `poradce.brno` | Bohumil Brněnský | Poradce | Brno | aktivní |
| `manazer` | Marie Manažerová | Manažer | Praha | aktivní |
| `manazer.brno` | Miroslav Moravec | Manažer | Brno | aktivní |
| `admin` | Adam Administrátor | Admin | — | aktivní |
| `blokovany` | Bořek Blokovaný | Poradce | Praha | **zablokovaný** |

| ID | Požadavek |
|---|---|
| AC-ROLE-04 | Navigace podle role. Poradce: Přehled, Klienti, Objednávky. Manažer: navíc Ke schválení. Admin: Přehled, Uživatelé. |
| AC-ROLE-05 | Přímý přístup na stránku mimo oprávnění (přes URL) zobrazí stránku „Přístup odepřen“ (HTTP API vrací `403`). |
| AC-ROLE-06 | Přístup k záznamu jiné pobočky (klient, objednávka) přes URL zobrazí „Přístup odepřen“, API vrací `403`. |
| AC-ROLE-07 | Nepřihlášený uživatel je na libovolné stránce přesměrován na `/prihlaseni`, API vrací `401`. |

## 5. Přihlášení

| ID | Požadavek |
|---|---|
| AC-AUTH-01 | Stránka `/prihlaseni`: pole „Uživatelské jméno“, „Heslo“ a tlačítko „Přihlásit se“. |
| AC-AUTH-02 | Na stránce je rámeček „Testovací účty“ se seznamem loginů z kap. 4, rolí a poznámkou u `blokovany`: „nesmí se přihlásit“. Heslo je uvedené. |
| AC-AUTH-03 | Správné údaje → přesměrování na `/prehled`, v hlavičce „Dobrý den, {křestní jméno}“ a role. |
| AC-AUTH-04 | Špatné jméno nebo heslo → hláška „Nesprávné uživatelské jméno nebo heslo.“ Hláška neprozrazuje, která část je špatně. |
| AC-AUTH-05 | Prázdné pole → hláška u pole „Vyplňte uživatelské jméno.“ / „Vyplňte heslo.“, požadavek se neodešle. |
| AC-AUTH-06 | Zablokovaný účet → hláška „Účet je zablokovaný. Kontaktujte administrátora.“ a nepřihlásí se. |
| AC-AUTH-07 | Heslo rozlišuje velká a malá písmena, uživatelské jméno ne. |
| AC-AUTH-08 | „Odhlásit se“ v hlavičce ukončí session a přesměruje na `/prihlaseni`. |
| AC-AUTH-09 | Session přes HTTP-only cookie, aby šla uložit přes Playwright `storageState`. |

## 6. Přehled (dashboard)

| ID | Požadavek |
|---|---|
| AC-DASH-01 | Poradce a manažer vidí dlaždice: „Moji klienti“ (počet klientů pobočky), „Rozpracované objednávky“ (koncepty, které vytvořil přihlášený uživatel) a „Dokončené tento měsíc“. Manažer navíc „Ke schválení“. |
| AC-DASH-02 | Admin vidí dlaždice „Aktivní uživatelé“ a „Zablokovaní uživatelé“. |
| AC-DASH-03 | Kliknutí na dlaždici vede na odpovídající filtrovaný seznam. |
| AC-DASH-04 | Na přehledu je dnešní datum (výukový moment pro maskování ve vizuálních testech). |

## 7. Klienti (mini CRM)

### 7.1 Seznam `/klienti`

| ID | Požadavek |
|---|---|
| AC-CLI-01 | Tabulka se sloupci Příjmení, Jméno, Rodné číslo, E-mail, Telefon a Stav, seřazená podle příjmení (A→Z, česká kolace). |
| AC-CLI-02 | Stránkování po 10 záznamech: „Předchozí“, „Další“, čísla stránek a text „Zobrazeno 11–20 z 27“. |
| AC-CLI-03 | Vyhledávací pole „Hledat klienta“: hledá v příjmení, jménu a rodném čísle, bez ohledu na velikost písmen a diakritiku. Rodné číslo najde s lomítkem i bez něj. Výsledek se aktualizuje po stisku Enter nebo tlačítka „Hledat“. |
| AC-CLI-04 | Bez výsledků se zobrazí „Žádný klient neodpovídá hledání.“ |
| AC-CLI-05 | Tlačítko „Nový klient“ vede na formulář. |
| AC-CLI-06 | Seed: Praha 27 klientů, Brno 12 klientů, z toho 2 neaktivní v každé pobočce. Jména jsou česká a realistická, data pevná. V Praze je mezi nimi klientka s RČ `855612/3455`. |

### 7.2 Založení a úprava klienta

Pole: Jméno*, Příjmení*, Rodné číslo*, E-mail*, Telefon*, Ulice a č. p.*, Město*, PSČ*.

| ID | Požadavek |
|---|---|
| AC-CLI-10 | Validace probíhá na serveru (jediný zdroj pravdy, stejné hlášky pro UI i API). UI po kliknutí na „Uložit“ odešle data a chyby ze serveru zobrazí u polí. Frontend záměrně nevaliduje nic navíc, jinak by zakryl serverové chování. |
| AC-CLI-11 | Rodné číslo: formát `RRMMDD/XXXX` nebo bez lomítka. Měsíc 01–12, u žen 51–62. Platné datum. Číslo dělitelné 11 (výjimka podle pravidla „zbytek 10 → kontrolní číslice 0“). Hláška: „Neplatné rodné číslo.“ Devítimístná RČ (před rokem 1954) se nepřijímají: „Podporujeme jen desetimístná rodná čísla.“ |
| AC-CLI-12 | Klient musí být plnoletý (≥ 18 let k dnešnímu dni podle data narození z RČ): „Klient musí být starší 18 let.“ |
| AC-CLI-13 | Rodné číslo je unikátní bez ohledu na lomítko: „Klient s tímto rodným číslem už existuje.“ (API `409`). |
| AC-CLI-14 | E-mail: `něco@doména.tld`, bez mezer: „Neplatný e-mail.“ |
| AC-CLI-15 | Telefon: 9 číslic, volitelně s předvolbou `+420` a mezerami (`+420 777 123 456`). Uloží se normalizovaně `+420777123456`. Hláška: „Neplatné telefonní číslo.“ |
| AC-CLI-16 | PSČ: 5 číslic, volitelně s mezerou (`110 00`): „Neplatné PSČ.“ |
| AC-CLI-17 | Povinné pole prázdné: „Toto pole je povinné.“ |
| AC-CLI-18 | Úspěšné uložení → toast „Klient {Jméno} {Příjmení} byl založen.“ a přesměrování na detail. |
| AC-CLI-19 | Klient se automaticky přiřadí k pobočce přihlášeného uživatele. |
| AC-CLI-20 | Úprava: stejný formulář, rodné číslo nejde změnit (pole je `disabled`). Po uložení toast „Změny byly uloženy.“ a detail hned zobrazí nové hodnoty. |
| AC-CLI-21 | Klienta lze deaktivovat a aktivovat tlačítkem v detailu. Neaktivní klient nemůže dostat novou objednávku. |

### 7.3 Detail `/klienti/:id`

| ID | Požadavek |
|---|---|
| AC-CLI-30 | Hlavička: jméno, stav (Aktivní/Neaktivní) a tlačítka „Upravit“, „Nová objednávka“, „Deaktivovat“ / „Aktivovat“. |
| AC-CLI-31 | Záložky: **Údaje** (všechna pole + datum narození a věk vypočtené z RČ), **Objednávky** (tabulka objednávek klienta) a **Dokumenty** (smlouvy ke stažení). |
| AC-CLI-32 | Datum narození se počítá z RČ správně včetně ženského měsíce (+50) a století (RR ≥ 54 → 19RR, jinak 20RR). |

## 8. Produkty

| ID | Produkt | Parametry | Pravidla |
|---|---|---|---|
| AC-PRD-01 | **Běžný účet** | měna (CZK / EUR), debetní karta (ano/ne) | poplatek 0 Kč, resp. 0 EUR. Souhrn zobrazuje měnu účtu. |
| AC-PRD-02 | **Spořicí účet** | počáteční vklad 0–1 000 000 Kč (celé Kč) | úrok 4,0 % p. a. do 250 000 Kč včetně, z částky nad tuto hranici 2,0 % p. a. Kalkulačka zobrazí „Očekávaný roční úrok“ (zaokrouhleno na celé Kč). Př.: 300 000 → 10 000 + 1 000 = **11 000 Kč**. |
| AC-PRD-03 | **Kreditní karta** | limit 10 000–200 000 Kč po 5 000, čistý měsíční příjem (Kč) | limit ≤ 3× příjem („Limit může být nejvýš trojnásobek příjmu.“). Limit **> 50 000 Kč vyžaduje schválení** manažerem. |

## 9. Objednávky

### 9.1 Průvodce `/objednavky/nova` (4 kroky)

| ID | Požadavek |
|---|---|
| AC-ORD-01 | Ukazatel kroků „1 Klient · 2 Produkt · 3 Souhrn · 4 Podpis“ se zvýrazněným aktuálním krokem. |
| AC-ORD-02 | **Krok 1 Klient:** vyhledání a výběr klienta. Při otevření z detailu klienta je klient předvyplněný. Neaktivního klienta nelze vybrat. |
| AC-ORD-03 | **Krok 2 Produkt:** výběr produktu (radio) a jeho parametry podle kap. 8 s validací. Kalkulačka úroku se přepočítává živě. |
| AC-ORD-04 | **Krok 3 Souhrn:** klient, produkt, parametry, vypočtené hodnoty, informace, zda bude potřeba schválení, a povinný checkbox „Klient souhlasí s obchodními podmínkami“. |
| AC-ORD-05 | Tlačítka „Zpět“ a „Pokračovat“. Zpět zachová vyplněná data. „Uložit jako koncept“ jde v krocích 2–3. |
| AC-ORD-06 | **Krok 4 Podpis:** vložený iframe podpisové komponenty (kap. 10). Po přijetí zprávy o podpisu se objednávka dokončí (AC-ORD-10). |
| AC-ORD-07 | Číslo objednávky `OBJ-{rok}-{6 číslic}`, vzestupně, přidělené při prvním uložení. |

### 9.2 Stavy

`Koncept → Čeká na podpis → (Ke schválení →) Dokončeno` a dále `Zamítnuto` a `Zrušeno`.

| ID | Požadavek |
|---|---|
| AC-ORD-10 | Po podpisu: pokud produkt vyžaduje schválení → **Ke schválení**, jinak → **Dokončeno**. |
| AC-ORD-11 | Při přechodu do Dokončeno se vygeneruje smlouva PDF do Dokumentů klienta. Název souboru `smlouva-{číslo objednávky}.pdf`. Obsahuje číslo objednávky, jméno klienta, produkt, parametry a **obrázek podpisu klienta** z tabletu (vykreslený z tahů, viz AC-SIGN-07). |
| AC-ORD-12 | **Princip čtyř očí:** nikdo nesmí schválit objednávku, kterou sám vytvořil. Tlačítka nejsou vidět, API vrací `403`. |
| AC-ORD-13 | Koncept a Čeká na podpis jde zrušit („Zrušit objednávku“ + potvrzovací dialog) → Zrušeno. |

### 9.3 Seznam `/objednavky` a schvalování `/schvalovani`

| ID | Požadavek |
|---|---|
| AC-ORD-20 | Seznam objednávek pobočky: Číslo, Klient, Produkt, Stav, Vytvořil, Datum. Filtr podle stavu (select). |
| AC-ORD-21 | Detail objednávky `/objednavky/:id` se všemi údaji a historií změn stavu (kdo, kdy). Koncept jde otevřít a pokračovat v průvodci. |
| AC-ORD-22 | `/schvalovani` (jen manažer): fronta Ke schválení své pobočky s tlačítky „Schválit“ a „Zamítnout“. |
| AC-ORD-23 | Zamítnutí vyžaduje důvod (min. 10 znaků): „Uveďte důvod zamítnutí (alespoň 10 znaků).“ |
| AC-ORD-24 | Schválení → Dokončeno + smlouva (AC-ORD-11). Toast „Objednávka {číslo} byla schválena.“ |
| AC-ORD-25 | Seed: v Praze 3 objednávky Ke schválení (vytvořené uživatelem `poradce`), 1 vytvořená uživatelem `manazer`, 4 Dokončené a 2 Koncepty. |

## 10. Podpisová komponenta „Barkleys Sign“ (iframe)

Samostatná malá aplikace na `localhost:3001` simuluje podpisový tablet. Podpis se kreslí myší na plátno.

| ID | Požadavek |
|---|---|
| AC-SIGN-01 | Vkládá se jako `<iframe title="Podpisový tablet">` s parametrem `?orderId=…`. |
| AC-SIGN-02 | Stav **Odpojeno**: tlačítko „Připojit tablet“. |
| AC-SIGN-03 | Po kliknutí zavolá `GET /api/tablet/status` (na origin 3001). Stav „Připojování…“ trvá 1–2 s, pak **Připojeno**: plátno (`<canvas aria-label="Plocha pro podpis">`) a tlačítka „Smazat“ a „Potvrdit podpis“. |
| AC-SIGN-04 | Pokud `/api/tablet/status` vrátí `{"online":false}`, chybu 5xx nebo neodpoví do 5 s → hláška „Tablet není dostupný.“ a tlačítko „Zkusit znovu“. Endpoint jde v testu mockovat přes `page.route`. |
| AC-SIGN-05 | Potvrzení vyžaduje dostatečný podpis (součet délek tahů ≥ 150 px), jinak „Podpis je příliš krátký. Podepište se prosím znovu.“ |
| AC-SIGN-06 | „Smazat“ vyčistí plátno. |
| AC-SIGN-07 | Po potvrzení `POST /api/signatures` (`{orderId, strokes}`, tahy jako pole bodů `[[x,y],…]` v souřadnicích plátna, max. 5 000 bodů) → stav **Podepsáno ✓** a `postMessage({type:'signed', orderId, signatureId})` rodiči (s kontrolou originu). |
| AC-SIGN-08 | Po 120 s nečinnosti ve stavu Připojeno → „Relace vypršela.“ a tlačítko „Začít znovu“. Testovat jde přes `page.clock`. |
| AC-SIGN-09 | Rodičovská stránka po přijetí zprávy zobrazí „Dokument byl podepsán.“ a tlačítko „Dokončit objednávku“. |

## 11. Administrace uživatelů `/uzivatele` (jen admin)

| ID | Požadavek |
|---|---|
| AC-ADM-01 | Tabulka uživatelů: Jméno, Login, Role, Pobočka, Stav. |
| AC-ADM-02 | „Nový uživatel“: Jméno*, Příjmení*, Login* (unikátní, malá písmena, číslice, tečka), Role*, Pobočka* (ne u Admina). Výchozí heslo `Barkleys123!`. |
| AC-ADM-03 | Úprava role a pobočky. |
| AC-ADM-04 | „Zablokovat“ / „Odblokovat“. Admin nemůže zablokovat sám sebe (tlačítko chybí, API `400`). |
| AC-ADM-05 | Matice oprávnění na stránce `/uzivatele/opravneni` (tabulka Role × Oprávnění, jen pro čtení). Kopíruje kap. 4. |

## 12. REST API

Všechny odpovědi jsou JSON. Chyby mají tvar `{"error":{"code":"…","message":"…","fields":{"pole":"hláška"}}}`.
Kódy: `400` validace, `401` nepřihlášen, `403` zakázáno, `404` nenalezeno, `409` duplicita.

| ID | Endpoint |
|---|---|
| AC-API-01 | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| AC-API-02 | `GET /api/clients?q=&page=&pageSize=`, `POST /api/clients`, `GET/PUT /api/clients/:id`, `POST /api/clients/:id/(de)activate`, `GET /api/clients/:id/(eligibility\|orders\|documents)` |
| AC-API-03 | `GET /api/orders?status=`, `POST /api/orders`, `GET/PUT /api/orders/:id`, `POST /api/orders/quote` (validace parametrů + souhrn), `POST /api/orders/:id/(submit\|sign\|approve\|reject\|cancel)`, `GET /api/approvals` |
| AC-API-04 | `GET /api/products`, `POST /api/products/savings/interest` (`{amount}` → `{interest}`) |
| AC-API-05 | `GET /api/documents/:id` (PDF ke stažení) |
| AC-API-06 | `GET/POST /api/users`, `PUT /api/users/:id`, `POST /api/users/:id/(block\|unblock)` |
| AC-API-07 | `POST /api/test/reset`: reset dat (bez autentizace, jen z `localhost`) |
| AC-API-08 | Odpovědi **nikdy** neobsahují hesla ani hashe. Objekt uživatele: `{id, firstName, lastName, login, role, branch, status}`. |
| AC-API-09 | API vynucuje stejná oprávnění a validace jako UI. Obejít UI nesmí umožnit nic navíc. |

## 13. Schované bugy

### 13.1 Mechanismus

| ID | Požadavek |
|---|---|
| AC-BUG-01 | Každý bug má ID `B01`–`B22` a vlastní přepínač. Bugy se navzájem neovlivňují: zapnutí libovolné kombinace nezmění chování jiného bugu. |
| AC-BUG-02 | Výchozí stav: všechny bugy vypnuté. Bez Akademie se aplikace chová přesně podle této specifikace. |
| AC-BUG-03 | Aktivní bugy se čtou ze souboru `progress/bugs.json` (`{"active":["B01","B05"]}`). Soubor zapisuje Akademie a je commitnutý ve forku studentky, aby CI běželo se stejným stavem. Změna souboru se projeví bez restartu (do 1 s). |
| AC-BUG-04 | Dočasný override pro ověřovač Akademie: `PUT /__control/bugs` `{"active":[…],"sabotage":[…]}` a `DELETE /__control/bugs` (návrat ke stavu ze souboru). Vyžaduje hlavičku `X-Akademie-Token` s hodnotou ze souboru `.data/control-token` (generuje se při prvním startu, je v `.gitignore`). Bez tokenu `403`. |
| AC-BUG-05 | Kód bugů není v UI ani v API nijak označený (žádné `bug` v názvech CSS tříd, testid ani odpovědích). |
| AC-BUG-06 | Každý bug je **deterministický**: se zapnutým bugem se projeví pokaždé. |
| AC-BUG-07 | Každý bug jde najít ručně v prohlížeči podle požadavků (Akademie je studentce ukazuje jako „Zadání“) a prokázat Playwright testem, který se zapnutým bugem selže a s vypnutým projde. |
| AC-BUG-08 | **Sabotáže** `P01`–`P22` (definice ve `spec-akademie.md` kap. 6.3–6.4) jsou implementované stejným mechanismem jako bugy, ale zapínají se jen přes control API. |

**Životní cyklus** (řídí Akademie): `zamčený → aktivní` (odemkne se s fází) `→ chycený → opravený`
(Akademie bug vypne, „vývojáři ho opravili“, a test studentky zezelená). Aplikace zná jen seznam aktivních.

### 13.2 Katalog

| ID | Fáze | Oblast | Bug (porušené AC) | Ruční nalezení | Důkaz testem |
|---|---|---|---|---|---|
| B01 | 0 | Přihlášení | Zablokovaný uživatel se přihlásí (AC-AUTH-06) | přihlásit se jako `blokovany` | po loginu je URL `/prehled` místo hlášky |
| B02 | 2 | Klienti | Toast po založení zobrazí příjmení dvakrát („Klient Novák Novák…“) (AC-CLI-18) | založit klienta | `toHaveText` / codegen assert na text toastu |
| B03 | 3 | Detail klienta | U žen je datum narození o 50 měsíců mimo, resp. neplatné (ženský měsíc se neodečte) (AC-CLI-32) | založit ženu, podívat se na datum narození | assert data narození v Údajích |
| B04 | 4 | Hledání | Hledání podle RČ s lomítkem nic nenajde (AC-CLI-03) | vyhledat seed klientku `855612/3455` s lomítkem a bez něj | `client-row` s filtrem má počet 1 |
| B05 | 4 | Stránkování | Druhá stránka začíná 12. záznamem, 11. klient chybí (AC-CLI-02) | porovnat konec 1. a začátek 2. stránky s celkovým počtem | posbírat příjmení napříč stránkami, ověřit počet 27 |
| B06 | 5 | Validace | RČ s neplatným kontrolním součtem projde (AC-CLI-11) | zadat `900101/1235` | očekávaná hláška „Neplatné rodné číslo.“ |
| B07 | 5 | Validace | Telefon s 8 číslicemi projde (AC-CLI-15) | zadat `77712345` | očekávaná hláška u telefonu |
| B08 | 5 | Validace | PSČ přijme písmena (`11A00`) (AC-CLI-16) | zadat PSČ s písmenem | očekávaná hláška u PSČ |
| B09 | 5 | Duplicita | Duplicitní RČ projde, když je zadané bez lomítka (AC-CLI-13) | založit existujícího klienta s RČ bez lomítka | očekávaná hláška o duplicitě |
| B10 | 6 | Úprava klienta | Po uložení úpravy detail ukazuje staré hodnoty až do reloadu (AC-CLI-20) | upravit telefon a podívat se na detail | assert nové hodnoty v detailu bez reloadu |
| B11 | 7 | Spořicí účet | Úrok nad 250 000 Kč se počítá 4 % z celé částky (300 000 → 12 000 místo 11 000) (AC-PRD-02) | kalkulačka s 300 000 | parametrizovaný test hranic (0, 250 000, 250 001, 300 000, 1 000 000) |
| B12 | 7 | Kreditní karta | Limit 55 000 Kč nevyžaduje schválení (hranice posunutá na > 60 000) (AC-PRD-03) | objednat kartu s limitem 55 000 | parametrizovaný test hranic schválení (50 000 / 55 000) |
| B13 | 7 | Běžný účet | Souhrn účtu v EUR ukazuje „Kč“ (AC-PRD-01) | objednat účet v EUR | parametrizace přes měny, assert souhrnu |
| B14 | 8 | Oprávnění | Poradce otevře `/schvalovani` přes URL a může schvalovat (AC-ROLE-05) | jako poradce zadat URL | `storageState` poradce, assert „Přístup odepřen“ |
| B15 | 8 | Čtyři oči | Manažer může schválit vlastní objednávku (AC-ORD-12) | `manazer` vytvoří a podepíše kartu 100 000, pak ji schválí | assert, že tlačítko „Schválit“ chybí |
| B16 | 8 | Oprávnění | Poradce Praha otevře detail klienta z Brna přes URL (AC-ROLE-06) | zadat URL brněnského klienta | assert „Přístup odepřen“ |
| B17 | 8 | Podpis | „Potvrdit podpis“ projde s prázdným plátnem (AC-SIGN-05) | potvrdit bez kreslení | v iframe (`frameLocator`) assert hlášky |
| B18 | 8 | Podpis | Při offline tabletu nebo 5xx se točí kolečko donekonečna, chybí hláška a „Zkusit znovu“ (AC-SIGN-04) | jen mockem | `page.route` na `/api/tablet/status` → assert hlášky |
| B19 | 8 | Smlouva | Stažený soubor se jmenuje `smlouva-undefined.pdf` (AC-ORD-11) | stáhnout smlouvu | `download.suggestedFilename()` |
| B20 | 8 | API | `GET /api/orders/:id` vrací v `createdBy` i `passwordHash` (AC-API-08) | jen přes API / DevTools | `request` test, assert chybějícího klíče |
| B21 | 8 | Vizuální | Dlaždice na přehledu mají rozbité zarovnání a tlačítko „Nový klient“ ztratí barvu. Zapíná ho Akademie **až po** mise „vytvoř baseline“ („nasazení nové verze“) | porovnat s dřívějškem | `toHaveScreenshot` (s maskou data) |
| B22 | 10 | Poznámky | Nová funkce Poznámky ke klientovi: nejnovější poznámka je dole místo nahoře (AC-NOTE-02) | přidat 2 poznámky | assert pořadí |

### 13.3 Funkce odemykaná ve fázi 10: Poznámky ke klientovi

Slouží jako „nová funkce“ pro misi s AI. Do fáze 10 není vidět (přepínač `features.notes`
v `progress/bugs.json`: `{"active":[…],"features":{"notes":true}}`).

| ID | Požadavek |
|---|---|
| AC-NOTE-01 | Záložka „Poznámky“ v detailu klienta: textarea „Nová poznámka“ (1–500 znaků, počítadlo znaků) a tlačítko „Přidat poznámku“. |
| AC-NOTE-02 | Seznam poznámek od nejnovější: autor, datum a čas, text. |
| AC-NOTE-03 | Autor může smazat svou poznámku (potvrzovací dialog), cizí ne. |
| AC-NOTE-04 | API `GET/POST /api/clients/:id/notes`, `DELETE /api/notes/:id`. |

## 14. Vzhled

| ID | Požadavek |
|---|---|
| AC-UI-01 | Seriózní bankovní vzhled: tmavě modrá + zlatá, logo „Barkleys“ s nenápadnou tlapkou. Studentka má mít pocit, že testuje reálný produkt. |
| AC-UI-02 | Layout: hlavička (logo, jméno a role, Odhlásit), levé menu, obsah. |
| AC-UI-03 | Stavy objednávek jako barevné štítky (`order-status`). |
| AC-UI-04 | Načítání zobrazuje spinner s `role="progressbar"` a `aria-label="Načítání"`. |

## 15. Ověření implementace

| ID | Požadavek |
|---|---|
| AC-VER-01 | Ověřovací Playwright sada v `app/verification/` (mimo `tests/` studentky) pokrývá každé `AC-*` aspoň jedním testem. Název testu začíná ID kritéria. |
| AC-VER-02 | Se všemi bugy vypnutými je celá sada zelená v Chromiu, Firefoxu i WebKitu. |
| AC-VER-03 | Pro každý bug `Bxx` existuje test `Bxx …`, který se zapnutým `Bxx` selže a s vypnutým projde. Ověřovač to spustí automaticky (`npm run verify:bugs`) a vypíše tabulku Bxx → OK/FAIL. |
| AC-VER-04 | Izolace bugů: test každého `Bxx` projde, když jsou zapnuté **všechny ostatní** bugy kromě `Bxx`. |
| AC-VER-05 | `npm run verify` spustí obojí a skončí kódem 0, jen když je všechno OK. Výstupem je přehled AC → splněno / nesplněno. |
