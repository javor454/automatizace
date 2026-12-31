# Akademie automatizace 🐾

Gamifikovaný kurz automatizace testů s Playwrightem pro juniorní manuální QA bez znalostí programování.

> Studentka tenhle soubor číst nebude. Vším ji provede **Akademie** a AI parťák **Žofré**.
> Tenhle README je pro toho, kdo Akademii rozjíždí (Jirka), a pro návštěvníky repa.

## Co tu je

- **Akademie** (`akademie/`): lokální webová appka. Mapa výletu, lekce, mise, odznaky, XP a Bugdex.
  Provede studentku vším od nastavení prostředí po CI pipeline.
- **Barkleys** (`app/`): malá bankovní aplikace. Klienti, objednávka produktu, podpisový tablet,
  role a oprávnění. Je to testovaný systém se schovanými bugy.
- **Žofré** 🐶: stará, ale moudrá čivava s brýlemi, senior QA engineer v Barkleys. Maskot Akademie
  a zároveň persona AI tutora (`AGENTS.md`).
- **Testy studentky** (`tests/`): to, co během kurzu napíše.

## Rozjetí Akademie (jednorázově, dělá Jirka)

Na jejím Macu:

1. Nainstaluj [Node.js LTS](https://nodejs.org/) (≥ 22) a [VS Code](https://code.visualstudio.com/).
   Ve VS Code spusť `Shell Command: Install 'code' command in PATH` (⌘⇧P).
2. Ve VS Code nainstaluj rozšíření **Playwright Test for VSCode** (Microsoft). Claude Code si
   nainstaluje sama v lekci 1.5.
3. Na GitHubu jí připrav účet (přihlášení přes Google) a fork tohoto repa. Pak naklonuj **její fork**:
   ```bash
   git clone https://github.com/<její-účet>/automatizace.git ~/automatizace
   cd ~/automatizace
   git remote add upstream https://github.com/javor454/automatizace.git
   git config user.name "Její Jméno"
   git config user.email "<id>+<její-účet>@users.noreply.github.com"   # GitHub → Settings → Emails
   npm install
   npx playwright install chromium
   npm run setup:mac        # vytvoří na ploše Akademie.command
   ```
   Akademie si její GitHub účet zjistí z `origin`. VS Code ke GitHubu přihlásí sama v lekci 1.4.
4. Dvojklik na **Akademie.command**. Otevře se Terminál (nechat otevřený) a prohlížeč s Akademií
   na <http://localhost:4000>. Akademie si sama spustí Barkleys na :3000.

Další kroky už řeší Akademie ve fázi 1: GitHub účet, fork, Claude Code, první test a první commit.

**Jirkův panel:** <http://localhost:4000/jirka> (PIN v `akademie/config.json`). Odemykání fází,
bugy, XP, záloha a reset postupu, self-test.

**Před tím, než kurz pustíš ženě** (pokud jsi ho zkoušel na jejím forku): v panelu dej *Resetovat
postup* a ve forku vrať historii na stav upstreamu (nebo fork smaž, vytvoř znovu a naklonuj podle kroku 3).
Smaž i svoje zkušební testy v `tests/` (kromě `tests/faze-01/ukazka.spec.ts`).

## Aktualizace kurzu

Opravy kurzu přibývají v tomhle repu (`upstream`), fork studentky se s ním sám nesynchronizuje.
V jejím klonu:

```bash
git pull upstream main   # nové verze Akademie, lekcí a Barkleys
git push                 # aktualizuje i její fork
```

Pak znovu spustit Akademie.command (přebuildí se sama). Alternativa: na GitHubu u forku tlačítko
**Sync fork** a potom `git pull`.

## Barkleys samostatně

```bash
npm install
npm run app        # http://localhost:3000 (podpisový tablet na :3001)
npm run reset      # data zpět do výchozího stavu
```

Přihlášení: účty jsou vypsané na přihlašovací stránce, heslo `Barkleys123!`.

Bugy se zapínají v `progress/bugs.json` (změna se projeví do 1 s, bez restartu), například
`{ "active": ["B01", "B11"], "features": { "notes": true } }`. Katalog bugů je v `docs/spec-app.md`
v kapitole 13.2.

## Ověření

```bash
npm run verify     # Barkleys (AC v Chromiu, Firefoxu, WebKitu + bugy a sabotáže) a Akademie (AK)
```

Výstupem jsou tabulky AC/AK → ✅/❌ (Barkleys ~10 min, Akademie ~30 min). Podrobnosti v `.data/verify-*.json`.
Kontrola obsahu lekcí zvlášť: `node akademie/scripts/lint-content.mjs`.

## Dokumentace

| Soubor | K čemu |
|---|---|
| `docs/PLAN.md` | osnova kurzu: fáze, lekce, mise, odznaky |
| `AGENTS.md` | instrukce a pravidla pro AI tutora |
| `docs/spec-app.md` | specifikace Barkleys |
| `docs/spec-akademie.md` | specifikace Akademie |
