// Content linter (AK-VER-06, AK-VER-07): every lesson exists, compiles and has the required parts;
// no spoilers about hidden bugs or sabotages in student-facing texts.
import { compile } from '@mdx-js/mdx';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONTENT = resolve(dirname(fileURLToPath(import.meta.url)), '../content');
const phases = JSON.parse(readFileSync(join(CONTENT, 'phases.json'), 'utf8'));
const bugdex = JSON.parse(readFileSync(join(CONTENT, 'bugdex.json'), 'utf8'));
const glossaryFile = join(CONTENT, 'slovnicek.json');
const glossary = new Set(JSON.parse(readFileSync(glossaryFile, 'utf8')).map((g) => g.id));
for (const d of readdirSync(CONTENT).filter((x) => /^faze-\d{2}$/.test(x))) {
  const f = join(CONTENT, d, 'slovnicek.json');
  if (existsSync(f)) for (const g of JSON.parse(readFileSync(f, 'utf8'))) glossary.add(g.id);
}
const only = process.argv.slice(2); // optional lesson ids to check

// AK-CNT-05: interactive elements expected per phase (at least one lesson of the phase uses each).
const REQUIRED = {
  0: [['0.1', 'Compare'], ['0.2', 'Sort'], ['0.2', 'Animation name="pyramid"']],
  1: [['1.2', 'Terminal'], ['1.4', 'Animation name="git-push"']],
  2: [['*', 'Steps'], ['*', 'Animation name="test-run"']],
  3: [['*', 'Blocks'], ['*', 'CodeExplorer']],
  4: [['*', 'LocatorLab']],
  5: [['*', 'Animation name="auto-waiting"'], ['*', 'Quiz']],
  6: [['*', 'ErrorDecoder']],
  7: [['*', 'Blocks']],
  8: [['*', 'Steps'], ['*', 'CodeExplorer']],
  9: [['*', 'Steps']],
  10: [['*', 'CodeExplorer'], ['*', 'Quiz']],
};
const VISUAL = /<(Compare|Animation|Shot)\b/;
const INTERACTIVE = /<(Quiz|Blocks|Sort|ErrorDecoder|LocatorLab|Terminal|Steps|SystemCheck|GithubSetup)\b|<CodeExplorer[^>]*\btask=/s;
const SPOILER = new RegExp(`\\b[BP]\\d{2}\\b|${bugdex.map((b) => b.name).join('|')}|sabot`, 'i');

const problems = [];
const lessonText = {};

for (const p of phases) {
  for (const l of p.lessons) {
    if (only.length && !only.includes(l.id)) continue;
    const [ph, n] = l.id.split('.');
    const file = join(CONTENT, `faze-${ph.padStart(2, '0')}`, `lekce-${n.padStart(2, '0')}.mdx`);
    const where = `lekce ${l.id}`;
    if (l.minutes > 45) problems.push(`${where}: odhad ${l.minutes} min > 45`);
    if (!existsSync(file)) { problems.push(`${where}: chybí soubor ${file}`); continue; }
    const src = readFileSync(file, 'utf8');
    lessonText[l.id] = src;
    try {
      await compile(src);
    } catch (e) {
      problems.push(`${where}: MDX se nepřeloží: ${e.message}`);
      continue;
    }
    const sections = Number(src.match(/export const meta = \{\s*sections:\s*(\d+)/)?.[1] ?? 0);
    const nums = [...src.matchAll(/<Section n=\{(\d+)\}/g)].map((m) => Number(m[1]));
    if (!sections) problems.push(`${where}: chybí export const meta = { sections: N }`);
    else if (nums.length !== sections || nums.some((x, i) => x !== i + 1)) problems.push(`${where}: sekce ${nums.join(',')} nesedí s meta.sections=${sections}`);
    if (!VISUAL.test(src)) problems.push(`${where}: chybí vizuální prvek (Compare/Animation/Shot)`);
    if (!INTERACTIVE.test(src)) problems.push(`${where}: chybí interaktivní cvičení`);
    if (!/<Zofre\b/.test(src)) problems.push(`${where}: chybí bublina Žofrého`);
    if (!/<Summary\b/.test(src)) problems.push(`${where}: chybí shrnutí <Summary>`);
    if (!/<Term\b/.test(src)) problems.push(`${where}: chybí nový pojem <Term>`);
    for (const m of src.matchAll(/<Term id="([^"]+)"/g)) if (!glossary.has(m[1])) problems.push(`${where}: pojem „${m[1]}“ není ve slovníčku`);
    const ids = [...src.matchAll(/<(Quiz|Blocks|Sort|CodeExplorer|ErrorDecoder|LocatorLab|Terminal|Steps|SystemCheck|GithubSetup)\b[^>]*?\bid="([^"]+)"/gs)].map((m) => `${m[1]}:${m[2]}`);
    const dup = ids.filter((x, i) => ids.indexOf(x) !== i);
    if (dup.length) problems.push(`${where}: duplicitní id cvičení ${dup.join(', ')}`);
    const stripped = src.replace(/export const [\s\S]*?`\n/g, '');
    const spoiler = stripped.match(SPOILER);
    if (spoiler) problems.push(`${where}: možný spoiler „${spoiler[0]}“`);
  }
}

if (!only.length) {
  for (const [ph, reqs] of Object.entries(REQUIRED)) {
    const phase = phases.find((p) => p.id === Number(ph));
    for (const [lesson, needle] of reqs) {
      const pool = lesson === '*' ? phase.lessons.map((l) => lessonText[l.id] ?? '') : [lessonText[lesson] ?? ''];
      if (!pool.some((t) => t.includes(`<${needle}`))) problems.push(`fáze ${ph}: chybí <${needle}> (${lesson === '*' ? 'v některé lekci' : `v lekci ${lesson}`})`);
    }
  }
  // Student-facing JSON texts must not leak bug details either.
  for (const f of ['zadani.json', 'slovnicek.json', 'phases.json']) {
    const m = readFileSync(join(CONTENT, f), 'utf8').match(SPOILER);
    if (m) problems.push(`${f}: možný spoiler „${m[0]}“`);
  }
  for (const d of readdirSync(CONTENT).filter((x) => /^faze-\d{2}$/.test(x))) {
    const f = join(CONTENT, d, 'mise.json');
    if (!existsSync(f)) { problems.push(`${d}: chybí mise.json`); continue; }
    const text = readFileSync(f, 'utf8').replace(/"id":\s*"P\d{2}"/g, '').replace(/"type":\s*"sabotage"/g, '');
    const m = text.match(SPOILER);
    if (m) problems.push(`${d}/mise.json: možný spoiler „${m[0]}“`);
  }
}

if (problems.length) {
  console.log(problems.map((p) => `❌ ${p}`).join('\n'));
  console.log(`\n${problems.length} problémů.`);
  process.exit(1);
}
console.log('✅ Obsah je v pořádku.');
