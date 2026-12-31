import { createContext, useContext, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../lib/api';
import { lessonDone, missionDone, useStore } from '../lib/store';
import { LessonProvider, useLesson } from '../lib/lesson';
import { mdxComponents } from '../widgets';
import { Zofre, ZofreSays } from '../components/Zofre';
import { AskZofre } from '../components/TestResults';
import { play } from '../lib/sound';

type LessonModule = { default: ComponentType<{ components?: Record<string, unknown> }>; meta?: { sections?: number } };
const lessonModules = import.meta.glob<LessonModule>('../../../content/faze-*/lekce-*.mdx');

export function lessonLoader(id: string) {
  const [phase, n] = id.split('.');
  const key = Object.keys(lessonModules).find((k) => k.endsWith(`/faze-${phase.padStart(2, '0')}/lekce-${n.padStart(2, '0')}.mdx`));
  return key ? lessonModules[key] : null;
}

export function PhasePage() {
  const { id } = useParams();
  const { state, phases, missions } = useStore();
  const phase = phases.find((p) => p.id === Number(id));
  if (!state || !phase) return null;
  if (phase.id > state.unlockedPhase) {
    return <ZofreSays mood="varuje">Tahle destinace je zatím zamčená. 🔒 Nejdřív dokonči předchozí. <Link to="/">Zpět na mapu</Link></ZofreSays>;
  }
  const mission = missions.find((m) => m.id === phase.mission);
  const lessonsLeft = phase.lessons.filter((l) => !lessonDone(state, l.id));
  const next = lessonsLeft[0];
  const total = phase.lessons.reduce((a, l) => a + l.minutes, 0);

  return (
    <section className="phase-page">
      <header className="phase-hero">
        <span className="phase-emoji" aria-hidden="true">{phase.emoji}</span>
        <div>
          <p className="muted">Fáze {phase.id} · {phase.destination}</p>
          <h1>{phase.title}</h1>
          <p className="phase-goal">🎯 {phase.goal}</p>
          <p className="muted">Odhad: asi {Math.round(total / 5) * 5} minut · odznak <strong>{phase.badge.name}</strong></p>
        </div>
      </header>
      <ol className="lesson-list">
        {phase.lessons.map((l, i) => {
          const done = lessonDone(state, l.id);
          const locked = !done && phase.lessons.slice(0, i).some((p) => !lessonDone(state, p.id));
          return (
            <li key={l.id} className={`lesson-item ${done ? 'done' : locked ? 'locked' : 'current'}`}>
              <span className="li-state">{done ? '✅' : locked ? '🔒' : '👉'}</span>
              {locked ? <span>{l.id} {l.title}</span> : <Link to={`/lekce/${l.id}`}>{l.id} {l.title}</Link>}
              <span className="muted">⏱️ ~{l.minutes} min</span>
            </li>
          );
        })}
        {mission && (
          <li className={`lesson-item mission-item ${missionDone(state, mission.id) ? 'done' : lessonsLeft.length ? 'locked' : 'current'}`}>
            <span className="li-state">{missionDone(state, mission.id) ? '🏅' : lessonsLeft.length && mission.parts.length === 1 ? '🔒' : '🎯'}</span>
            {lessonsLeft.length && mission.parts.length === 1 ? <span>Mise: {mission.title}</span> : <Link to={`/mise/${mission.id}`}>Mise: {mission.title}</Link>}
          </li>
        )}
      </ol>
      <div className="phase-actions">
        {next ? <Link className="btn btn-primary btn-big" to={`/lekce/${next.id}`}>Pokračovat lekcí {next.id} →</Link>
          : mission && !missionDone(state, mission.id) ? <Link className="btn btn-primary btn-big" to={`/mise/${mission.id}`}>Na misi! 🎯</Link>
            : <Link className="btn btn-big" to="/">Zpět na mapu 🗺️</Link>}
      </div>
    </section>
  );
}

// ---- sections revealed one by one (AK-UI-04) ----
const SectionCtx = createContext<{ revealed: number; total: number; reveal: (n: number) => void } | null>(null);

function Section({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  const ctx = useContext(SectionCtx);
  if (!ctx || n > ctx.revealed) return null;
  const last = n === ctx.total;
  return (
    <section className="lesson-section" aria-labelledby={`sec-${n}`}>
      <h2 id={`sec-${n}`}><span className="sec-num">{n}</span> {title}</h2>
      {children}
      {!last && n === ctx.revealed && (
        <button type="button" className="btn btn-primary" onClick={() => { play('click'); ctx.reveal(n + 1); }}>Pokračovat ↓</button>
      )}
    </section>
  );
}

function LessonFooter({ id, allRevealed, nextHref }: { id: string; allRevealed: boolean; nextHref: string }) {
  const lesson = useLesson();
  const { state, setState } = useStore();
  const navigate = useNavigate();
  const done = lessonDone(state, id);
  const pending = lesson?.pending ?? [];
  const ready = allRevealed && pending.length === 0;
  const finish = async () => {
    setState(await api(`/api/lessons/${id}/complete`, {}));
    play('success');
    navigate(nextHref);
  };
  return (
    <footer className="lesson-footer">
      {done ? (
        <Link className="btn btn-primary btn-big" to={nextHref}>Pokračovat →</Link>
      ) : (
        <button type="button" className="btn btn-primary btn-big" disabled={!ready} onClick={finish}>Dokončit lekci (+20 XP)</button>
      )}
      {!done && !ready && <p className="muted">{!allRevealed ? 'Projdi všechny části lekce.' : `Zbývá dokončit cvičení: ${pending.length}.`}</p>}
    </footer>
  );
}

export function LessonPage() {
  const { id = '' } = useParams();
  const { state, phases } = useStore();
  const phase = phases.find((p) => p.lessons.some((l) => l.id === id));
  const meta = phase?.lessons.find((l) => l.id === id);
  const [mod, setMod] = useState<LessonModule | null | 'missing'>(null);
  const [revealed, setRevealed] = useState(1);
  useEffect(() => {
    setMod(null);
    const loader = lessonLoader(id);
    if (!loader) { setMod('missing'); return; }
    loader().then(setMod);
    // Remember opened sections, so an accidental navigation away does not lose the place.
    const saved = Number(localStorage.getItem(`akademie:revealed:${id}`) ?? 0);
    setRevealed(lessonDone(state, id) ? 99 : Math.max(1, saved));
    window.scrollTo(0, 0);
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!state || !phase || !meta) return null;
  if (phase.id > state.unlockedPhase) return <ZofreSays mood="varuje">Tahle lekce je zatím zamčená. 🔒 <Link to="/">Zpět na mapu</Link></ZofreSays>;
  if (mod === 'missing') return <ZofreSays mood="premysli">Tuhle lekci jsem ještě nedopsal. 🐾 <Link to={`/faze/${phase.id}`}>Zpět</Link></ZofreSays>;
  if (!mod) return <Zofre mood="premysli" size={80} />;
  const Content = mod.default;
  const total = mod.meta?.sections ?? 1;

  const idx = phase.lessons.findIndex((l) => l.id === id);
  const nextLesson = phase.lessons[idx + 1];
  const nextHref = nextLesson ? `/lekce/${nextLesson.id}` : `/mise/${phase.mission}`;
  const progress = Math.min(100, (Math.min(revealed, total) / total) * 100);

  return (
    // key: every lesson gets fresh exercise registrations and widget state.
    <LessonProvider key={id} lessonId={id}>
      <article className="lesson">
        <header className="lesson-head">
          <Link to={`/faze/${phase.id}`} className="muted">← {phase.emoji} {phase.title}</Link>
          <h1>{meta.id} {meta.title}</h1>
          <div className="lesson-meta">
            <span>⏱️ ~{meta.minutes} min</span>
            <span className="xp-bar lesson-progress" aria-label={`Postup v lekci ${Math.round(progress)} %`}><span style={{ width: `${progress}%` }} /></span>
            <AskZofre where={`Lekce ${meta.id} ${meta.title}`} label="🐶 Nerozumím, zeptám se Žofrého" />
          </div>
        </header>
        <SectionCtx.Provider value={{ revealed, total, reveal: (n: number) => { setRevealed(n); localStorage.setItem(`akademie:revealed:${id}`, String(n)); } }}>
          <Content components={{ ...mdxComponents, Section }} />
        </SectionCtx.Provider>
        <LessonFooter id={id} allRevealed={revealed >= total} nextHref={nextHref} />
      </article>
    </LessonProvider>
  );
}
