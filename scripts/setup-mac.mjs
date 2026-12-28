// `npm run setup:mac` (AK-TECH-03): creates Akademie.command on the Desktop. Double-click starts everything.
import { chmodSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const desktop = process.env.SETUP_DESKTOP ?? join(homedir(), 'Desktop');
if (!existsSync(desktop)) mkdirSync(desktop, { recursive: true });
const file = join(desktop, 'Akademie.command');
const nodeBin = dirname(process.execPath);

writeFileSync(file, `#!/bin/zsh
# Spustí Akademii automatizace. Okno terminálu nech otevřené.
export PATH="${nodeBin}:$PATH"
cd "${root}"
clear
echo "🐾 Akademie se spouští…"
echo "(Až budeš chtít skončit, zavři okno nebo stiskni Ctrl+C.)"
npm start
`);
chmodSync(file, 0o755);
console.log(`Hotovo: ${file}`);
