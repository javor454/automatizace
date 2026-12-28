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

_Postup doplníme podle `docs/spec-akademie.md`._ Rámcově:

1. Nainstalovat Node.js LTS a VS Code.
2. Naklonovat repo a nainstalovat závislosti.
3. Spustit Akademii a otevřít ji v prohlížeči.

Další kroky už řeší Akademie ve fázi 1: GitHub účet, fork, Claude Code, první test a první commit.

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
npm run verify     # akceptační kritéria v Chromiu, Firefoxu a WebKitu + všechny bugy a sabotáže
```

Výstupem je tabulka AC → ✅/❌. Podrobnosti jsou v `.data/verify-*.json`.

## Dokumentace

| Soubor | K čemu |
|---|---|
| `docs/PLAN.md` | osnova kurzu: fáze, lekce, mise, odznaky |
| `AGENTS.md` | instrukce a pravidla pro AI tutora |
| `docs/spec-app.md` | specifikace Barkleys |
| `docs/spec-akademie.md` | specifikace Akademie |
