// Student progress in progress/ (AK-TECH-06). Atomic writes, schemaVersion, and bugs.json derived
// from progress so Barkleys (and CI in the fork) always see the same set of active bugs.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CONTENT_DIR, bugStateFile, course, env } from './config.ts';
import { emit } from './events.ts';

export type Phase = {
  id: number; title: string; destination: string; emoji: string; goal: string;
  badge: { id: string; name: string };
  lessons: { id: string; title: string; minutes: number }[];
  mission: string;
};
export type BugMeta = { id: string; phase: number; area: string; hint: string; name: string; description: string };

export const phases: Phase[] = JSON.parse(readFileSync(resolve(CONTENT_DIR, 'phases.json'), 'utf8'));
export const bugdex: BugMeta[] = JSON.parse(readFileSync(resolve(CONTENT_DIR, 'bugdex.json'), 'utf8'));

export type BugProgress = { state: 'caught'; caughtAt: string; testTitle: string; testFile: string; regression: boolean };
export type Session = { start: string; end: string };

export type State = {
  schemaVersion: 1;
  student: { name: string; githubUser: string; email: string };
  createdAt: string;
  welcomed: boolean;
  unlockedPhase: number;
  lessons: Record<string, { completedAt: string }>;
  exercises: Record<string, { completedAt: string; perfect: boolean }>;
  missions: Record<string, { completedAt: string | null; parts: Record<string, string> }>;
  forms: Record<string, unknown>;
  badges: { id: string; at: string }[];
  xp: number;
  xpLog: { at: string; amount: number; reason: string }[];
  bugs: Record<string, BugProgress>;
  b21Triggered: boolean;
  finished: string | null;
  training: { sessions: Session[]; current: { start: string; lastActivity: string } | null; bestStreak: number };
  settings: { sound: boolean };
};

export const emptyState = (): State => ({
  schemaVersion: 1,
  student: { name: '', githubUser: '', email: '' },
  createdAt: new Date().toISOString(),
  welcomed: false,
  unlockedPhase: 0,
  lessons: {},
  exercises: {},
  missions: {},
  forms: {},
  badges: [],
  xp: 0,
  xpLog: [],
  bugs: {},
  b21Triggered: false,
  finished: null,
  training: { sessions: [], current: null, bestStreak: 0 },
  settings: { sound: true },
});

const stateFile = () => resolve(env.progressDir, 'state.json');
let state: State;
let revision = Date.now();

function atomicWrite(file: string, content: string) {
  mkdirSync(resolve(file, '..'), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}`;
  writeFileSync(tmp, content);
  renameSync(tmp, file);
}

export function loadState(): State {
  if (existsSync(stateFile())) {
    const raw = JSON.parse(readFileSync(stateFile(), 'utf8'));
    // Fill keys added in later versions of the schema.
    state = { ...emptyState(), ...raw, training: { ...emptyState().training, ...(raw.training ?? {}) } };
  } else {
    state = emptyState();
  }
  writeBugState();
  return state;
}

export const getState = () => state;

export function save() {
  // Monotonic revision: the UI drops snapshots older than what it already shows.
  revision += 1;
  atomicWrite(stateFile(), `${JSON.stringify(state, null, 2)}\n`);
  writeBugState();
  emit('state', publicState());
}

export function update(fn: (s: State) => void) {
  fn(state);
  save();
}

/** Bugs whose phase is unlocked and that were not caught yet (B21 waits for its trigger). */
export function activeBugs(s: State = state): string[] {
  return bugdex
    .filter((b) => b.phase <= s.unlockedPhase && !s.bugs[b.id])
    .filter((b) => b.id !== 'B21' || s.b21Triggered)
    .map((b) => b.id);
}

export function writeBugState() {
  const content = { active: activeBugs(), features: { notes: state.unlockedPhase >= 10 } };
  const file = bugStateFile();
  const next = `${JSON.stringify(content, null, 2)}\n`;
  if (existsSync(file) && readFileSync(file, 'utf8') === next) return;
  atomicWrite(file, next);
}

export function addXp(amount: number, reason: string) {
  const before = levelFor(state.xp);
  state.xp += amount;
  state.xpLog.push({ at: new Date().toISOString(), amount, reason });
  const after = levelFor(state.xp);
  if (after.index > before.index) emit('celebrate', { kind: 'level', title: after.title, level: after.index + 1 });
}

export function levelFor(xp: number) {
  let index = 0;
  course.levels.forEach((l, i) => { if (xp >= l.xp) index = i; });
  const next = course.levels[index + 1];
  return { index, title: course.levels[index].title, xp, nextXp: next?.xp ?? null, currentXp: course.levels[index].xp };
}

export function backupState(): string {
  const file = resolve(env.progressDir, `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  if (existsSync(stateFile())) copyFileSync(stateFile(), file);
  return file;
}

export function resetState() {
  const backup = backupState();
  // Bug reports belong to the old run too; keep them next to the state backup.
  const reports = resolve(env.progressDir, 'reports');
  if (existsSync(reports)) renameSync(reports, backup.replace(/\.json$/, '-reports'));
  state = emptyState();
  save();
}

/** State as the UI sees it — bug details stay hidden until caught (AK-DEX-01/05). */
export function publicState() {
  const s = state;
  const visible = bugdex.filter((b) => b.phase <= s.unlockedPhase);
  return {
    ...s,
    rev: revision,
    level: levelFor(s.xp),
    bugdex: visible.map((b) => {
      const caught = s.bugs[b.id];
      if (caught) {
        return { slot: b.id, area: b.area, state: 'caught', name: b.name, description: b.description,
          caughtAt: caught.caughtAt, testTitle: caught.testTitle, regression: caught.regression };
      }
      // A written report for the area leaves a paw print 🐾 (AK-DEX-02).
      const tracked = ((s.forms.reports as { area: string }[]) ?? []).some((r) => r.area === b.area);
      return { slot: b.id, area: b.area, state: tracked ? 'track' : 'silhouette', hint: b.hint };
    }),
  };
}
