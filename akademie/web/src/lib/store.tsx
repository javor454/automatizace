import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type AppState, type Mission, type Phase } from './api';
import { setSoundEnabled } from './sound';

export type Celebration = { kind: string; [k: string]: any };
export type RunEvent = { phase: string; label?: string; title?: string; ok?: boolean; passed?: number; total?: number };

type Store = {
  state: AppState | null;
  phases: Phase[];
  missions: Mission[];
  refresh: () => Promise<void>;
  setState: (s: AppState) => void;
  celebrations: Celebration[];
  dismissCelebration: () => void;
  run: { active: boolean; label: string; log: RunEvent[] };
  toasts: { id: number; text: string; kind: string }[];
  toast: (text: string, kind?: string) => void;
};

const Ctx = createContext<Store>(null as unknown as Store);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setRawState] = useState<AppState | null>(null);
  // Responses can arrive out of order; never replace a newer snapshot with an older one.
  const setState = useCallback((next: AppState) => {
    setRawState((cur) => (cur && next.rev < cur.rev ? cur : next));
  }, []);
  const [phases, setPhases] = useState<Phase[]>([]);
  const [missions, setMissions] = useState<Mission[]>([]);
  const [celebrations, setCelebrations] = useState<Celebration[]>([]);
  const [run, setRun] = useState<Store['run']>({ active: false, label: '', log: [] });
  const [toasts, setToasts] = useState<Store['toasts']>([]);

  const refresh = useCallback(async () => setState(await api<AppState>('/api/state')), [setState]);
  const toast = useCallback((text: string, kind = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);

  useEffect(() => {
    refresh();
    api<{ phases: Phase[]; missions: Mission[] }>('/api/content').then((c) => { setPhases(c.phases); setMissions(c.missions); });
    const es = new EventSource('/api/events');
    es.addEventListener('state', () => { refresh(); });
    es.addEventListener('celebrate', (e) => setCelebrations((c) => [...c, JSON.parse((e as MessageEvent).data)]));
    es.addEventListener('toast', (e) => { const d = JSON.parse((e as MessageEvent).data); toast(d.text, d.kind); });
    es.addEventListener('barkleys', () => { refresh(); });
    const onRun = (e: Event) => {
      const d: RunEvent = JSON.parse((e as MessageEvent).data);
      setRun((r) => {
        if (d.phase === 'start' && d.label) return { active: true, label: d.label, log: [...r.log.slice(-40), d] };
        return { ...r, log: [...r.log.slice(-40), d] };
      });
    };
    es.addEventListener('run', onRun);
    return () => es.close();
  }, [refresh, toast]);

  useEffect(() => { if (state) setSoundEnabled(state.settings.sound); }, [state]);

  const value: Store = {
    state, phases, missions, refresh, setState,
    celebrations, dismissCelebration: () => setCelebrations((c) => c.slice(1)),
    run, toasts, toast,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx);

/** Wraps a long-running action (mission check, sniffing) with the "Žofré čmuchá" overlay. */
export function useBusy() {
  const [busy, setBusy] = useState(false);
  const wrap = async <T,>(fn: () => Promise<T>): Promise<T> => {
    setBusy(true);
    window.dispatchEvent(new CustomEvent('akademie:busy', { detail: true }));
    try {
      return await fn();
    } finally {
      setBusy(false);
      window.dispatchEvent(new CustomEvent('akademie:busy', { detail: false }));
    }
  };
  return { busy, wrap };
}

export const lessonDone = (s: AppState | null, id: string) => !!s?.lessons[id];
export const missionDone = (s: AppState | null, id: string) => !!s?.missions[id]?.completedAt;
export const phaseDone = (s: AppState | null, p: Phase) => missionDone(s, p.mission);
