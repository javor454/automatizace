// Setup widgets for phase 1 and 9: Steps, SystemCheck, GithubSetup, OpenInVSCode, Term, Shot.
import { Children, isValidElement, useState, type ReactElement, type ReactNode } from 'react';
import { api } from '../lib/api';
import { useExercise } from '../lib/lesson';
import { useStore } from '../lib/store';
import glossary from '@content/slovnicek.json';

const images = import.meta.glob('../../../content/img/*.{png,svg,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const imageUrl = (name: string) => Object.entries(images).find(([k]) => k.split('/').pop()!.replace(/\.\w+$/, '') === name)?.[1];

export function Shot({ src, alt, caption }: { src: string; alt: string; caption?: string }) {
  const url = imageUrl(src);
  return (
    <figure className="shot">
      {url ? <img src={url} alt={alt} loading="lazy" /> : <div className="shot-missing">🖼️ {alt}</div>}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export function Step(_props: { title: string; check?: string; children?: ReactNode }) {
  return null; // rendered by <Steps>
}

export function Steps({ id, children }: { id: string; children: ReactNode }) {
  const ex = useExercise(`steps-${id}`);
  const { state } = useStore();
  const steps = Children.toArray(children).filter(isValidElement) as ReactElement<{ title: string; check?: string; children?: ReactNode }>[];
  const [done, setDone] = useState<boolean[]>(() => steps.map(() => ex.done));
  const [checking, setChecking] = useState<number | null>(null);
  const [message, setMessage] = useState<Record<number, string>>({});

  const mark = (i: number) => {
    const next = done.map((d, j) => (j === i ? true : d));
    setDone(next);
    if (next.every(Boolean)) ex.complete(false);
  };
  const runCheck = async (i: number, name: string) => {
    setChecking(i);
    try {
      const r = await api<{ ok: boolean; detail?: string }>('/api/system/check', { name });
      setMessage((m) => ({ ...m, [i]: r.ok ? `✅ ${r.detail ?? 'V pořádku.'}` : `❌ ${r.detail ?? 'Zatím ne.'}` }));
      if (r.ok) mark(i);
    } finally {
      setChecking(null);
    }
  };

  return (
    <div className="exercise steps">
      <div className="ex-head"><span className="ex-kind">🪜 Krok za krokem</span>{ex.done && <span className="ex-done">✓ splněno</span>}</div>
      <ol className="step-list">
        {steps.map((s, i) => {
          const isDone = ex.done || done[i];
          const active = !isDone && done.slice(0, i).every(Boolean);
          return (
            <li key={i} className={`step ${isDone ? 'done' : active ? 'active' : 'future'}`}>
              <h4><span className="step-num">{isDone ? '✓' : i + 1}</span> {s.props.title}</h4>
              {(active || isDone) && <div className="step-body">{s.props.children}</div>}
              {active && (
                <div className="step-actions">
                  {s.props.check
                    ? <button type="button" className="btn btn-primary" disabled={checking === i} onClick={() => runCheck(i, s.props.check!)}>{checking === i ? 'Ověřuji…' : 'Zkontrolovat'}</button>
                    : <button type="button" className="btn btn-primary" onClick={() => mark(i)}>Hotovo ✓</button>}
                  {message[i] && <span className="step-msg">{message[i]}</span>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!state && null}
    </div>
  );
}

export function SystemCheck({ id, check, label }: { id: string; check: string; label: string }) {
  const ex = useExercise(`check-${id}`);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; detail?: string }>('/api/system/check', { name: check });
      setMsg(r.ok ? `✅ ${r.detail ?? 'V pořádku.'}` : `❌ ${r.detail ?? 'Zatím ne.'}`);
      if (r.ok) ex.complete(false);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="exercise system-check">
      <button type="button" className="btn btn-primary" onClick={run} disabled={busy}>{busy ? 'Ověřuji…' : label}</button>
      {(msg || ex.done) && <span className="step-msg">{msg || '✅ Ověřeno'}</span>}
    </div>
  );
}

export function GithubSetup({ id }: { id: string }) {
  const ex = useExercise(`github-${id}`);
  const { state, setState } = useStore();
  const [user, setUser] = useState(state?.student.githubUser ?? '');
  const [name, setName] = useState(state?.student.name ?? '');
  const [email, setEmail] = useState(state?.student.email ?? '');
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const upstream = state?.upstream;
  const say = (t: string) => setLog((l) => [...l, t]);

  const verifyAccount = async () => {
    setBusy(true);
    try {
      const st = await api('/api/student', { githubUser: user });
      setState(st);
      const r = await api<{ ok: boolean; detail?: string }>('/api/system/check', { name: 'github-user-exists' });
      say(r.ok ? `✅ Účet nalezen: ${r.detail}` : `❌ ${r.detail}`);
    } finally { setBusy(false); }
  };
  const switchFork = async () => {
    setBusy(true);
    try {
      const r = await api<{ ok: boolean; detail?: string }>('/api/system/switch-fork', { user, name, email });
      if (!r.ok) { say(`❌ ${r.detail}`); return; }
      say(`✅ Projekt teď míří na tvůj fork: ${r.detail}`);
      const f = await api<{ ok: boolean; detail?: string }>('/api/system/check', { name: 'origin-is-fork' });
      say(f.ok ? `✅ GitHub potvrzuje fork: ${f.detail}` : `❌ ${f.detail}`);
      if (f.ok) ex.complete(false);
    } finally { setBusy(false); }
  };

  return (
    <div className="exercise github-setup">
      <div className="ex-head"><span className="ex-kind">🐙 Tvůj GitHub</span>{ex.done && <span className="ex-done">✓ splněno</span>}</div>
      <div className="form-row">
        <label htmlFor="gh-user">Uživatelské jméno na GitHubu</label>
        <input id="gh-user" value={user} onChange={(e) => setUser(e.target.value.trim())} placeholder="napr. jana-testerka" />
        <button type="button" className="btn" onClick={verifyAccount} disabled={busy || !user}>Ověřit účet</button>
      </div>
      {upstream && user && (
        <p>Teď klikni na <a href={`https://github.com/${upstream.owner}/${upstream.repo}/fork`} target="_blank" rel="noreferrer">vytvořit fork projektu</a> a na GitHubu potvrď tlačítkem <em>Create fork</em>.</p>
      )}
      <div className="form-row">
        <label htmlFor="gh-name">Tvoje jméno (pro podpis commitů)</label>
        <input id="gh-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="form-row">
        <label htmlFor="gh-email">E-mail (doporučujeme noreply adresu z GitHubu)</label>
        <input id="gh-email" value={email} onChange={(e) => setEmail(e.target.value.trim())} placeholder="12345+jmeno@users.noreply.github.com" />
      </div>
      <button type="button" className="btn btn-primary" onClick={switchFork} disabled={busy || !user || !name || !email}>Přepnout na můj fork</button>
      <div className="fork-visual" aria-hidden="true">
        <span className="pc">💻 tvůj počítač</span><span className="arrow">⇄</span><span className="gh">🐙 github.com/{user || '…'}/{upstream?.repo}</span>
      </div>
      {log.map((l, i) => <p key={i} className="step-msg">{l}</p>)}
    </div>
  );
}

/** Link to the student's fork (GitHub user is detected from the origin remote). */
export function MyFork() {
  const { state } = useStore();
  const user = state?.student.githubUser;
  if (!state || !user) {
    return <p className="callout callout-warning">Tvůj fork zatím nevidím. Řekni Jirkovi, ať ho propojí s projektem (README, krok Rozjetí Akademie).</p>;
  }
  const url = `https://github.com/${user}/${state.upstream.repo}`;
  return (
    <p className="my-fork">🐙 Tvůj fork: <a href={url} target="_blank" rel="noreferrer">{url.replace('https://', '')}</a></p>
  );
}

export function OpenInVSCode({ path, label }: { path: string; label?: string }) {
  const { state } = useStore();
  const abs = state ? `${state.paths.root}/${path}`.replace(/\/+/g, '/') : '';
  return (
    <span className="open-vscode">
      <a className="btn btn-vscode" href={`vscode://file${abs}`}>🧑‍💻 {label ?? `Otevřít ${path} ve VS Code`}</a>
      <button type="button" className="btn btn-small" onClick={() => navigator.clipboard.writeText(abs)} title="Zkopírovat cestu">📋</button>
    </span>
  );
}

type Entry = { id: string; term: string; explain: string; analogy: string; lesson: string };

export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const entry = (glossary as Entry[]).find((g) => g.id === id);
  const [open, setOpen] = useState(false);
  if (!entry) return <>{children}</>;
  return (
    <span className="term" tabIndex={0} onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
      {children ?? entry.term}
      {open && (
        <span className="term-tip" role="tooltip">
          <strong>{entry.term}</strong> {entry.explain}
          <em> {entry.analogy}</em>
        </span>
      )}
    </span>
  );
}
