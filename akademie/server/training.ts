// Training timer, activity tracking, daily streak and hour milestones (AK-GAM-04..06).
import { watch, existsSync, mkdirSync } from 'node:fs';
import { env } from './config.ts';
import { getState, save, type State } from './progress.ts';
import { emit } from './events.ts';

const IDLE_MS = 20 * 60_000;
const MIN_DAY_MINUTES = 15;
const MILESTONES_H = [1, 5, 10, 20, 35];

const minutes = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 60_000);
const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function allSessions(s: State, now = new Date().toISOString()) {
  const list = [...s.training.sessions];
  if (s.training.current) list.push({ start: s.training.current.start, end: now });
  return list;
}

export function stats(s: State = getState()) {
  const now = new Date();
  const sessions = allSessions(s, now.toISOString());
  const total = sessions.reduce((a, x) => a + minutes(x.start, x.end), 0);
  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const week = sessions.filter((x) => Date.parse(x.start) >= weekStart.getTime()).reduce((a, x) => a + minutes(x.start, x.end), 0);

  const perDay = new Map<string, number>();
  for (const x of sessions) perDay.set(dayKey(x.start), (perDay.get(dayKey(x.start)) ?? 0) + minutes(x.start, x.end));
  // Streak counts back from today; today not trained yet doesn't break it.
  let streak = 0;
  const cursor = new Date(now);
  if ((perDay.get(dayKey(cursor.toISOString())) ?? 0) < MIN_DAY_MINUTES) cursor.setDate(cursor.getDate() - 1);
  while ((perDay.get(dayKey(cursor.toISOString())) ?? 0) >= MIN_DAY_MINUTES) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  const brokeStreak = streak === 0 && s.training.bestStreak > 0;
  return {
    totalMinutes: Math.round(total),
    weekMinutes: Math.round(week),
    streak,
    bestStreak: Math.max(s.training.bestStreak, streak),
    welcomeBack: brokeStreak,
    running: !!s.training.current,
    currentStart: s.training.current?.start ?? null,
  };
}

function checkMilestones(before: number, after: number) {
  for (const h of MILESTONES_H) if (before < h * 60 && after >= h * 60) emit('celebrate', { kind: 'hours', hours: h });
}

export function startTraining() {
  const s = getState();
  if (s.training.current) return;
  const now = new Date().toISOString();
  s.training.current = { start: now, lastActivity: now };
  save();
}

export function stopTraining(at?: string) {
  const s = getState();
  const cur = s.training.current;
  if (!cur) return;
  const before = stats(s).totalMinutes - minutes(cur.start, new Date().toISOString());
  s.training.sessions.push({ start: cur.start, end: at ?? new Date().toISOString() });
  s.training.current = null;
  const st = stats(s);
  s.training.bestStreak = st.bestStreak;
  checkMilestones(before, st.totalMinutes);
  save();
}

let lastSave = 0;
export function activity() {
  const s = getState();
  if (!s.training.current) return;
  s.training.current.lastActivity = new Date().toISOString();
  if (Date.now() - lastSave > 60_000) {
    lastSave = Date.now();
    save();
  }
}

export function startTrainingWatchers() {
  setInterval(() => {
    const cur = getState().training.current;
    if (cur && Date.now() - Date.parse(cur.lastActivity) > IDLE_MS) stopTraining(cur.lastActivity);
  }, 60_000).unref();
  if (!existsSync(env.testsDir)) mkdirSync(env.testsDir, { recursive: true });
  try {
    watch(env.testsDir, { recursive: true }, () => activity());
  } catch {
    // Recursive watch is unsupported on some platforms; Akademie interactions still count.
  }
}
