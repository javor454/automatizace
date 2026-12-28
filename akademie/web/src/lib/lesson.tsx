// Lesson context: interactive exercises register themselves, and "Dokončit lekci" unlocks only
// when all of them are completed (AK-UI-04).
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { useStore } from './store';
import { play } from './sound';

type LessonCtx = {
  lessonId: string;
  register: (id: string) => void;
  complete: (id: string, perfect?: boolean) => void;
  isDone: (id: string) => boolean;
  pending: string[];
};

const Ctx = createContext<LessonCtx | null>(null);

export function LessonProvider({ lessonId, children }: { lessonId: string; children: ReactNode }) {
  const { state, setState } = useStore();
  const [registered, setRegistered] = useState<string[]>([]);
  const [local, setLocal] = useState<Record<string, boolean>>({});
  const key = (id: string) => `${lessonId}:${id}`;

  const register = useCallback((id: string) => setRegistered((r) => (r.includes(id) ? r : [...r, id])), []);
  const isDone = useCallback((id: string) => !!local[id] || !!state?.exercises[key(id)], [local, state]); // eslint-disable-line react-hooks/exhaustive-deps
  const complete = useCallback((id: string, perfect = false) => {
    if (local[id]) return;
    setLocal((l) => ({ ...l, [id]: true }));
    play('success');
    api('/api/exercises/' + encodeURIComponent(key(id)), { perfect }).then(setState).catch(() => {});
  }, [local, setState]); // eslint-disable-line react-hooks/exhaustive-deps

  const pending = registered.filter((id) => !isDone(id));
  return <Ctx.Provider value={{ lessonId, register, complete, isDone, pending }}>{children}</Ctx.Provider>;
}

export const useLesson = () => useContext(Ctx);

/** Registers an exercise within the current lesson; works (no-op) outside lessons too. */
export function useExercise(id: string | undefined) {
  const ctx = useLesson();
  const registered = useRef(false);
  useEffect(() => {
    if (ctx && id && !registered.current) {
      registered.current = true;
      ctx.register(id);
    }
  }, [ctx, id]);
  return {
    done: !!(ctx && id && ctx.isDone(id)),
    complete: (perfect = false) => { if (ctx && id) ctx.complete(id, perfect); },
  };
}
