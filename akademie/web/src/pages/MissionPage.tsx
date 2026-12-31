import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { api, type Mission, type TestResult } from '../lib/api';
import { lessonDone, useBusy, useStore } from '../lib/store';
import { ZofreSays } from '../components/Zofre';
import { TestResults, AskZofre } from '../components/TestResults';
import { SniffResult, type Sniff } from '../components/SniffResult';
import { OpenInVSCode } from '../widgets/setup';
import { play } from '../lib/sound';

type CheckResponse = {
  ok: boolean; missionDone: boolean; sniffPath: string | null;
  results: { label: string; ok: boolean | null; message: string }[];
  tests: TestResult[]; failures: TestResult[];
};

function Hints({ hints }: { hints: string[] }) {
  const [shown, setShown] = useState(0);
  return (
    <div className="hints">
      <h3>💡 Nápovědy</h3>
      {hints.slice(0, shown).map((h, i) => <p key={i} className="hint"><strong>Nápověda {i + 1}:</strong> {h}</p>)}
      {shown < hints.length && (
        <button type="button" className="btn btn-small" onClick={() => { play('click'); setShown(shown + 1); }}>
          {shown === 0 ? 'Potřebuju nápovědu' : `Ukaž nápovědu ${shown + 1}`}
        </button>
      )}
      {shown === hints.length && <p className="muted">Pořád to nejde? Zeptej se Žofrého ve VS Code. Rád ti to vysvětlí krok po kroku.</p>}
    </div>
  );
}

type TestCase = { name: string; steps: string[]; expected: string };

function TestCaseForm() {
  const { state, setState, toast } = useStore();
  const initial: TestCase[] = (state?.forms.testcases as TestCase[]) ?? [{ name: '', steps: ['', ''], expected: '' }];
  const [cases, setCases] = useState<TestCase[]>(initial);
  const update = (i: number, patch: Partial<TestCase>) => setCases((c) => c.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = async () => { setState(await api('/api/forms/testcases', { data: cases })); toast('Test casy uloženy. 💾'); };
  return (
    <div className="testcase-form">
      <h3>📝 Tvoje test casy pro přihlášení</h3>
      {cases.map((c, i) => (
        <fieldset key={i} className="tc">
          <legend>Test case {i + 1}</legend>
          <label htmlFor={`tc-name-${i}`}>Název</label>
          <input id={`tc-name-${i}`} value={c.name} onChange={(e) => update(i, { name: e.target.value })} placeholder="např. Přihlášení se správným heslem" />
          {c.steps.map((s, j) => (
            <div key={j} className="tc-step">
              <label htmlFor={`tc-${i}-step-${j}`}>Krok {j + 1}</label>
              <input id={`tc-${i}-step-${j}`} value={s} onChange={(e) => update(i, { steps: c.steps.map((x, k) => (k === j ? e.target.value : x)) })} />
            </div>
          ))}
          <button type="button" className="btn btn-small" onClick={() => update(i, { steps: [...c.steps, ''] })}>+ Přidat krok</button>
          <label htmlFor={`tc-exp-${i}`}>Očekávaný výsledek</label>
          <input id={`tc-exp-${i}`} value={c.expected} onChange={(e) => update(i, { expected: e.target.value })} />
        </fieldset>
      ))}
      <div className="row">
        <button type="button" className="btn" onClick={() => setCases([...cases, { name: '', steps: ['', ''], expected: '' }])}>+ Další test case</button>
        <button type="button" className="btn btn-primary" onClick={save}>Uložit test casy</button>
      </div>
    </div>
  );
}

function PartCard({ mission, part, unlocked }: { mission: Mission; part: Mission['parts'][number]; unlocked: boolean }) {
  const { state, refresh } = useStore();
  const { busy, wrap } = useBusy();
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [sniff, setSniff] = useState<Sniff | null>(null);
  const [error, setError] = useState('');
  const done = !!state?.missions[mission.id]?.parts[part.id];

  const check = () => wrap(async () => {
    setError('');
    setSniff(null);
    try {
      const r = await api<CheckResponse>(`/api/missions/${mission.id}/${part.id}/check`, {});
      setResult(r);
      if (!r.ok) play('oops');
      if (r.ok && r.sniffPath) setSniff(await api<Sniff>('/api/sniff', { path: r.sniffPath }));
      await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  });

  return (
    <section className={`part-card ${done ? 'done' : ''}`}>
      <h3>{done ? '✅' : '🎯'} {part.title}</h3>
      {!unlocked && <p className="muted">🔒 Odemkne se po dokončení lekce {part.lesson}.</p>}
      <ul className="criteria">
        {part.criteria.map((c, i) => {
          const r = result?.results[i];
          const icon = done && !r ? '✅' : !r ? '⬜' : r.ok === true ? '✅' : r.ok === null ? '⏸️' : '❌';
          return (
            <li key={i} className={r ? (r.ok ? 'ok' : 'fail') : ''}>
              <span>{icon}</span> {c.label}
              {r && !r.ok && <p className="crit-msg">{r.message}</p>}
            </li>
          );
        })}
      </ul>
      {unlocked && (
        <button type="button" className="btn btn-primary btn-big" disabled={busy} onClick={check}>{done ? 'Zkontrolovat znovu' : 'Zkontrolovat misi'}</button>
      )}
      {error && <p className="lab-error" role="alert">{error}</p>}
      {result?.ok && <ZofreSays mood="slavi">Výborně! {result.missionDone ? 'Celá mise je splněná. 🏅' : 'Tahle část je hotová.'}{mission.phase >= 1 ? ' Nezapomeň uložit postup: commit a push.' : ''}</ZofreSays>}
      {result && !result.ok && (
        <>
          <ZofreSays mood="premysli">Ještě něco chybí. Podívej se na červené body výše. Pomůže nápověda nebo otázka na mě.</ZofreSays>
          <TestResults tests={result.failures} where={`Mise ${mission.id}: ${part.title}`} />
          <AskZofre where={`Mise ${mission.id}: ${part.title}`} problem={result.results.filter((r) => !r.ok).map((r) => `- ${r.label}: ${r.message}`).join('\n')} />
        </>
      )}
      {sniff && <SniffResult result={sniff} />}
    </section>
  );
}

export function MissionPage() {
  const { id } = useParams();
  const { state, missions, phases, toast } = useStore();
  const mission = missions.find((m) => m.id === id);
  const phase = phases.find((p) => p.mission === id);
  if (!state || !mission || !phase) return null;
  if (phase.id > state.unlockedPhase) return <ZofreSays mood="varuje">Tahle mise je zatím zamčená. 🔒 <Link to="/">Zpět na mapu</Link></ZofreSays>;
  const allLessons = phase.lessons.every((l) => lessonDone(state, l.id));
  const done = !!state.missions[mission.id]?.completedAt;

  return (
    <section className="mission-page">
      <Link to={`/faze/${phase.id}`} className="muted">← {phase.emoji} {phase.title}</Link>
      <h1>🎯 Mise {mission.id}: {mission.title}</h1>
      {done && <p className="mission-done">🏅 Splněno! Odznak {phase.badge.name} je tvůj.</p>}
      <ZofreSays mood="vysvetluje">{mission.story}</ZofreSays>
      <div className="mission-brief">
        <p className="phase-goal">🎯 <strong>Cíl:</strong> {mission.goal}</p>
        <ol className="mission-steps">{mission.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
        <div className="row">
          {mission.folder && <OpenInVSCode path={`tests/${mission.folder}`} label={`Otevřít složku tests/${mission.folder} ve VS Code`} />}
          {mission.prepare && (
            <button type="button" className="btn" onClick={async () => {
              const r = await api<{ copied: string[] }>(`/api/missions/${mission.id}/prepare`, {});
              toast(r.copied.length ? `Připraveno: ${r.copied.join(', ')}` : 'Soubory už máš připravené.');
            }}>📦 {mission.prepare.label}</button>
          )}
        </div>
      </div>
      {mission.id === 'M0' && (
        <>
          <TestCaseForm />
          <p>🐛 Až narazíš na něco, co se chová jinak, než říká <Link to="/zadani">Zadání</Link>, napiš hlášení v <Link to="/bugdex">Bugdexu</Link>.</p>
        </>
      )}
      <Hints hints={mission.hints} />
      {!allLessons && mission.parts.length === 1 && <ZofreSays mood="varuje">Misi odemkneš, až dokončíš všechny lekce této fáze.</ZofreSays>}
      {mission.parts.map((part) => (
        <PartCard key={part.id} mission={mission} part={part}
          unlocked={mission.parts.length === 1 ? allLessons : !part.lesson || lessonDone(state, part.lesson)} />
      ))}
    </section>
  );
}
