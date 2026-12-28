# Plán kurzu

Cesta je rozdělená do 11 fází. Každá fáze je **destinace na mapě** v Akademii a končí **odznakem**.
Fáze se skládá z lekcí a každá lekce má:

1. **Výklad**: krátký, s obrázky a animací („test case vlevo, kód vpravo“).
2. **Zkus si**: interaktivní cvičení přímo v Akademii (kvíz, skládání testu z bloků, hledání lokátoru).
3. **Mise**: úkol ve VS Code proti Barkleys. Akademie ji ověří automaticky a přidělí XP.

Odhady času jsou orientační. Lekce trvá ~30–45 min a celkem je to ~35 h, tedy při 2–3 sezeních
týdně zhruba 3–4 měsíce. Bez termínů.

Princip: **nejdřív ručně, pak automaticky.** Bug, který najde rukama, potom chytí testem.

---

## Fáze 0: Proč? 🧭 · odznak *Zvědavý čumák* · ~1 h

Cíl: pochopit, k čemu je automatizace a jak souvisí s tím, co už umí.

- 0.1 Co je automatický test: test case a skript vedle sebe, stejné kroky.
- 0.2 Co automatizovat a co ne: opakované regrese ano, jednorázový průzkum ne. Testovací pyramida.
- **Mise:** projde Barkleys ručně a do Akademie zapíše 3 test casy pro přihlášení.
  Při tom **vystopuje první bug ručně** a napíše na něj hlášení (stopa 🐾 v Bugdexu).
  Chycený 🏆 bude, až na něj napíše test.

## Fáze 1: Dílna 🛠️ · odznak *Mistr dílny* · ~2 h

Cíl: mít připravené prostředí a spustit první test jedním klikem. Celé nastavení probíhá
v Akademii krok za krokem se screenshoty. Studentka nečte žádný README.

Výchozí stav: Jirka jí na Macu rozjel Akademii (Node, VS Code, klon repa). Všechno ostatní dělá sama.

- 1.1 Prohlídka dílny: co je VS Code, Node a npm a proč je potřebujeme. „Výbava na výlet.“
- 1.2 Terminál: 5 příkazů (`pwd`, `ls`, `cd`, `npm`, Ctrl+C). Přirovnání: Finder ovládaný textem.
- 1.3 GitHub: založení účtu (profesionální jméno, bude vidět v portfoliu) a fork repa.
  Akademie ověří, že fork existuje, a pomůže přepnout lokální repo na fork.
- 1.4 Git vizuálně: commit a push přes panel Source Control. „Ukládání pozice ve hře.“
- 1.5 AI parťák Žofré: instalace Claude Code do VS Code, přihlášení, jak se ptát, co umí
  a co za tebe dělat nebude.
- 1.6 Spuštění Barkleys a hotového ukázkového testu přes panel Testing ve VS Code.
- **Mise:** zelený ukázkový test + první commit na jejím forku.

## Fáze 2: Nahrávání 🎬 · odznak *Režisérka* · ~2 h

Cíl: vytvořit první vlastní test bez psaní kódu.

- 2.1 Codegen („Record new“): klikám a Playwright píše kód.
- 2.2 UI mode: test běží a vidím každý krok.
- 2.3 Trace viewer: časová osa testu, „záznam ze hry“.
- **Mise:** nahraje přihlášení poradce a založení klienta. Oba testy zelené.

## Fáze 3: Čtení kódu 📖 · odznak *Luštitelka* · ~3 h

Cíl: rozumět tomu, co nahrála. Jen nutné minimum TypeScriptu.

- 3.1 Proměnná, text (string), číslo. „Krabička se štítkem.“
- 3.2 Funkce a volání. „Recept.“
- 3.3 `async` / `await`: „počkej, než se krok dokončí“. Stačí pravidlo, ne teorie.
- 3.4 Anatomie testu: `test()`, `page`, lokátor, akce, `expect`. Skládání testu z bloků.
- **Mise:** v nahraném testu změní data klienta a ke každému řádku napíše česky komentář, co dělá.

## Fáze 4: Lokátory 🔍 · odznak *Stopařka* · ~3 h

Cíl: umět spolehlivě najít jakýkoliv prvek na stránce.

- 4.1 Co je lokátor a proč na stabilitě záleží.
- 4.2 `getByRole`, `getByLabel`, `getByText`, `getByPlaceholder`, `getByTestId` a jejich pořadí.
- 4.3 Pick locator ve VS Code a základy DevTools v prohlížeči.
- 4.4 Zúžení a filtr: řádek v tabulce klientů, `filter({ hasText })`, `nth`.
- **Mise:** najde lokátory pro všechny kroky průvodce objednávkou. Test, který vyhledá klienta
  a otevře jeho detail.

## Fáze 5: Ověřování ✅ · odznak *Strážkyně* · ~3 h

Cíl: test, který opravdu něco ověřuje. Bez asercí není test.

- 5.1 `expect` a web-first asserce: `toBeVisible`, `toHaveText`, `toHaveURL`, `toHaveValue`.
- 5.2 Auto-waiting: proč se nečeká natvrdo.
- 5.3 Negativní testy: validace formuláře (rodné číslo, e-mail, telefon).
- 5.4 Soft asserce a čitelné chybové zprávy.
- **Mise:** sada testů validací při zakládání klienta. Chytá první bugy testem.

## Fáze 6: Detektivka 🕵️ · odznak *Detektivka* · ~3 h

Cíl: neztratit se, když test zčervená.

- 6.1 Jak číst chybovou hlášku: co čekal, co dostal, kde.
- 6.2 Trace viewer, screenshoty, video.
- 6.3 Debug mód a krokování.
- 6.4 Flaky testy: proč test jednou projde a jednou ne, a jak to řešit (ne `waitForTimeout`).
- **Mise:** opraví sadu připravených „rozbitých“ testů. Každý je rozbitý jinak.

## Fáze 7: Pořádek 🗂️ · odznak *Architektka* · ~4 h

Cíl: testy, které se dají udržovat.

- 7.1 `test.describe`, `beforeEach`, `afterEach`.
- 7.2 Testovací data: konstanty, generování unikátních dat, reset dat appky.
- 7.3 Parametrizované testy: jeden test pro všechny produkty.
- 7.4 Page Object: třída pro stránku. „Ovladač ke stránce.“
- **Mise:** refaktor dosavadních testů do Page Objectů (Login, Klienti, Objednávka).

## Fáze 8: Pokročilé mise 🚀 · odznak *Elitní trenérka* · ~7 h

Cíl: pokrýt reálné scénáře z bankovní appky.

- 8.1 Role a oprávnění: přihlášení přes `storageState`, testy toho, co poradce smí a nesmí.
- 8.2 Podpisový tablet: práce s iframe a kreslení podpisu myší.
- 8.3 Mockování sítě: tablet offline, timeout, chyba serveru (`page.route`).
- 8.4 Stažení smlouvy a ověření souboru.
- 8.5 API testy: `request`, příprava dat přes API, rychlejší testy.
- 8.6 Vizuální porovnání: `toHaveScreenshot`.
- 8.7 Velká závěrečná mise: end-to-end scénář od klienta přes objednávku a podpis po schválení manažerem.
- **Mise:** dílčí mise po každé lekci (podsložky `tests/faze-08/role|podpis|mock|smlouva|api|vizual|e2e`).

## Fáze 9: Portfolio 🏆 · odznak *Profesionálka* · ~3 h

Cíl: testy běží samy a je co ukázat zaměstnavateli.

- 9.1 Git workflow: branch, commit, push, pull request.
- 9.2 GitHub Actions: testy po každém pushi, zelený badge.
- 9.3 HTML report publikovaný na GitHub Pages.
- 9.4 README portfolia: co je testované, jak, výsledky.
- **Mise:** zelená pipeline + veřejný report + README.

## Fáze 10: AI parťák 🤖 · odznak *Krotitelka AI* · ~2 h

Cíl: používat AI jako pomocníka a umět kontrolovat, co vytvoří.

- 10.1 Jak zadat AI úkol: kontext, cíl, kritéria.
- 10.2 Code review AI výstupu: najdi chyby v AI-vygenerovaném testu.
- 10.3 Playwright MCP a test agenti (planner / generator / healer).
- **Mise:** nechá AI vygenerovat test na novou funkci, zreviduje ho a opraví.

## Finále 🎓

- Certifikát z Akademie (počet hodin, odznaky, chycené bugy).
- Veřejné GitHub repo s testy, pipeline a reportem.

---

## Gamifikace (shrnutí, detaily ve `spec-akademie.md`)

- **Mapa výletu:** fáze jsou destinace a odemykají se postupně.
- **Odznaky:** jeden za každou fázi.
- **XP a levely:** za lekce, mise a chycené bugy.
- **Bugdex:** sbírka schovaných bugů. Ruční hlášení = stopa 🐾, chycený 🏆 = existuje test, který
  se s bugem selže a bez něj projde. Chycený bug „vývojáři opraví“ a test zezelená.
- **Maskot Žofré** 🐶: stará, ale moudrá čivava s brýlemi, senior QA engineer v Barkleys.
  Provází lekcemi a vystupuje i jako AI tutor.
- **Akademie je jediné rozhraní:** studentka nečte README ani kód. Všechno (nastavení, výklad,
  mise, nápovědy) je v Akademii nebo v rozhovoru se Žofré.
- **Čas bez závazku:** odhad času u lekce, počítadlo odtrénovaných hodin, denní série 🔥 s rekordem (přerušení bez negativních hlášek).
- **Automatické ověření misí:** Akademie čte výsledky testů a hodnotí sama.

## Schované bugy (zásady, katalog ve `spec-app.md`)

- ~20 bugů, které se zapínají postupně podle fáze, aby odpovídaly tomu, co už umí.
- Kategorie: validace, oprávnění, výpočty, stavy UI, podpis, API, vizuální.
- Každý bug: nejdřív nalezitelný ručně, potom prokazatelný testem.

## Další kroky

1. `docs/spec-app.md`: specifikace Barkleys s akceptačními kritérii a katalogem bugů.
2. `docs/spec-akademie.md`: specifikace Akademie s akceptačními kritérii.
3. Implementace podle specifikací a ověření všech akceptačních kritérií.
