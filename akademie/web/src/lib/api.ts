export async function api<T = any>(path: string, body?: unknown, opts: { method?: string; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(path, {
    method: opts.method ?? (body !== undefined ? 'POST' : 'GET'),
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...opts.headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Něco se pokazilo.');
  return data as T;
}

export type BugSlot = {
  slot: string; area: string; state: 'silhouette' | 'track' | 'caught';
  hint?: string; name?: string; description?: string; caughtAt?: string; testTitle?: string; regression?: boolean;
};

export type Phase = {
  id: number; title: string; destination: string; emoji: string; goal: string;
  badge: { id: string; name: string };
  lessons: { id: string; title: string; minutes: number }[];
  mission: string;
};

export type Criterion = { type: string; label: string; fail: string; path?: string; min?: number; id?: string; check?: string };
export type Mission = {
  id: string; phase: number; title: string; story: string; goal: string; steps: string[]; hints: string[];
  folder?: string; prepare?: { from: string; to: string; label: string };
  parts: { id: string; title: string; lesson?: string; criteria: Criterion[]; onComplete?: string }[];
};

export type AppState = {
  rev: number;
  student: { name: string; githubUser: string; email: string };
  welcomed: boolean;
  unlockedPhase: number;
  lessons: Record<string, { completedAt: string }>;
  exercises: Record<string, { completedAt: string; perfect: boolean }>;
  missions: Record<string, { completedAt: string | null; parts: Record<string, string> }>;
  forms: Record<string, any>;
  badges: { id: string; at: string }[];
  xp: number;
  bugs: Record<string, unknown>;
  b21Triggered: boolean;
  finished: string | null;
  settings: { sound: boolean };
  level: { index: number; title: string; xp: number; nextXp: number | null; currentXp: number };
  levels: { title: string; xp: number }[];
  bugdex: BugSlot[];
  stats: { totalMinutes: number; weekMinutes: number; streak: number; bestStreak: number; welcomeBack: boolean; running: boolean; currentStart: string | null };
  barkleys: string;
  paths: { root: string; tests: string };
  barkleysUrl: string;
  upstream: { owner: string; repo: string; httpsUrl: string };
};

export type TestResult = {
  id: string; file: string; line: number; title: string; status: string; durationMs: number;
  error?: { message: string; file?: string; line?: number }; trace?: string;
  translation?: { kind: string; what: string; where: string; original: string };
};
