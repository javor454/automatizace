// Bugdex, Zadání, Slovníček and Profil.
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { useBusy, useStore } from '../lib/store';
import { ZofreSays } from '../components/Zofre';
import { Badge } from '../components/Badge';
import { SniffResult, type Sniff } from '../components/SniffResult';
import zadani from '@content/zadani.json';
import glossary from '@content/slovnicek.json';

type Requirement = { id: string; text: string };
type ZSection = { id: string; title: string; unlockPhase: number; intro?: string; items: Requirement[] };

export function BugdexPage() {
  const { state, setState, toast } = useStore();
  const { busy, wrap } = useBusy();
  const [sniff, setSniff] = useState<Sniff | null>(null);
  const [form, setForm] = useState({ area: '', title: '', steps: '', expected: '', actual: '', severity: 'Střední', requirement: '' });
  const [error, setError] = useState('');
  if (!state) return null;
  const areas = [...new Set(state.bugdex.filter((b) => b.state !== 'caught').map((b) => b.area))];
  const caught = state.bugdex.filter((b) => b.state === 'caught').length;
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      setState(await api('/api/reports', form));
      toast('Hlášení uloženo. 🐾 Stopa je v Bugdexu.');
      setForm({ area: '', title: '', steps: '', expected: '', actual: '', severity: 'Střední', requirement: '' });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <section className="bugdex">
      <div className="map-head">
        <div>
          <h1>🐛 Bugdex</h1>
          <p>Chyceno <strong>{caught}</strong> z {state.bugdex.length} bugů, které se teď v Barkleys schovávají. Chyť je všechny!</p>
        </div>
        <button type="button" className="btn btn-sniff" disabled={busy} onClick={() => wrap(async () => setSniff(await api<Sniff>('/api/sniff', {})))}>🐾 Pustit Žofrého čmuchat</button>
      </div>
      {sniff && <SniffResult result={sniff} />}
      {state.bugdex.length === 0 && <ZofreSays mood="vita">Zatím tu nic není. První bugy se objeví hned na začátku výletu.</ZofreSays>}
      <div className="bug-grid">
        {state.bugdex.map((b) => (
          <article key={b.slot} className={`bug-card bug-${b.state}`}>
            {b.state === 'caught' ? (
              <>
                <div className="bug-art">🫙🐛</div>
                <h3>{b.name}</h3>
                <p className="muted">{b.area}</p>
                <p>{b.description}</p>
                <p className="bug-meta">Chycen testem „{b.testTitle}“{b.regression ? ' · 🔁 regrese' : ''}</p>
                {((state.forms.reports as { area: string; title: string }[]) ?? []).filter((r) => r.area === b.area).slice(0, 1).map((r) => (
                  <p key={r.title} className="bug-meta">📝 Tvoje hlášení: {r.title}</p>
                ))}
              </>
            ) : (
              <>
                <div className="bug-art silhouette">{b.state === 'track' ? '🐾' : '❓'}</div>
                <h3>{b.state === 'track' ? 'Stopa nalezena' : '???'}</h3>
                <p className="muted">{b.area}</p>
                <p>{b.hint}</p>
              </>
            )}
          </article>
        ))}
      </div>

      <form className="report-form" onSubmit={submit}>
        <h2>📝 Nahlásit bug</h2>
        <p className="muted">Hlášení je trénink psaní bug reportů a patří do tvého portfolia. Chycený bude, až na něj napíšeš test.</p>
        {error && <p className="lab-error" role="alert">{error}</p>}
        <label htmlFor="r-area">Oblast</label>
        <select id="r-area" value={form.area} onChange={set('area')}>
          <option value="">Vyber oblast…</option>
          {areas.map((a) => <option key={a} value={a}>{a}</option>)}
          <option value="Jiné">Jiné</option>
        </select>
        <label htmlFor="r-title">Název</label>
        <input id="r-title" value={form.title} onChange={set('title')} placeholder="Krátce a výstižně: co je špatně" />
        <label htmlFor="r-req">Požadavek ze Zadání (nepovinné)</label>
        <input id="r-req" value={form.requirement} onChange={set('requirement')} placeholder="např. Z-PRI-03" />
        <label htmlFor="r-steps">Kroky k reprodukci</label>
        <textarea id="r-steps" rows={4} value={form.steps} onChange={set('steps')} placeholder={'1. Otevři…\n2. Klikni na…'} />
        <label htmlFor="r-expected">Očekávaný výsledek</label>
        <textarea id="r-expected" rows={2} value={form.expected} onChange={set('expected')} />
        <label htmlFor="r-actual">Skutečný výsledek</label>
        <textarea id="r-actual" rows={2} value={form.actual} onChange={set('actual')} />
        <label htmlFor="r-sev">Závažnost</label>
        <select id="r-sev" value={form.severity} onChange={set('severity')}>
          {['Nízká', 'Střední', 'Vysoká', 'Kritická'].map((s) => <option key={s}>{s}</option>)}
        </select>
        <button className="btn btn-primary">Uložit hlášení (+10 XP)</button>
      </form>
      {((state.forms.reports as { file: string; title: string; area: string }[]) ?? []).length > 0 && (
        <div className="my-reports">
          <h3>Moje hlášení</h3>
          <ul>{(state.forms.reports as { file: string; title: string; area: string }[]).map((r) => <li key={r.file}>🐾 {r.title} <span className="muted">· {r.area}</span></li>)}</ul>
        </div>
      )}
    </section>
  );
}

export function ZadaniPage() {
  const { state } = useStore();
  if (!state) return null;
  const sections = (zadani as ZSection[]).filter((s) => s.unlockPhase <= state.unlockedPhase);
  return (
    <section className="zadani">
      <h1>📋 Zadání: Barkleys</h1>
      <ZofreSays mood="vysvetluje">Tohle je zadání od produktového vlastníka. Takhle se má Barkleys chovat. Co se chová jinak, je bug. Každý požadavek má ID, můžeš ho uvést v hlášení.</ZofreSays>
      <nav className="zadani-toc" aria-label="Obsah zadání">{sections.map((s) => <a key={s.id} href={`#${s.id}`}>{s.title}</a>)}</nav>
      {sections.map((s) => (
        <section key={s.id} id={s.id} className="zadani-section">
          <h2>{s.title}</h2>
          {s.intro && <p>{s.intro}</p>}
          <ul>{s.items.map((r) => <li key={r.id}><code>{r.id}</code> {r.text}</li>)}</ul>
        </section>
      ))}
    </section>
  );
}

type Entry = { id: string; term: string; explain: string; analogy: string; lesson: string };

export function GlossaryPage() {
  const [q, setQ] = useState('');
  const list = (glossary as Entry[]).filter((g) => (g.term + g.explain).toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.term.localeCompare(b.term, 'cs'));
  return (
    <section className="glossary">
      <h1>📖 Slovníček</h1>
      <label htmlFor="g-search" className="sr-only">Hledat pojem</label>
      <input id="g-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Hledat pojem…" />
      <dl>
        {list.map((g) => (
          <div key={g.id} className="g-entry">
            <dt>{g.term}</dt>
            <dd>{g.explain} <em>{g.analogy}</em> <Link to={`/lekce/${g.lesson}`} className="muted">lekce {g.lesson}</Link></dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ProfilePage() {
  const { state, phases, setState } = useStore();
  const [name, setName] = useState(state?.student.name ?? '');
  if (!state) return null;
  const has = (id: string) => state.badges.some((b) => b.id === id);
  const s = state.stats;
  const fmt = (m: number) => `${Math.floor(m / 60)} h ${m % 60} min`;
  return (
    <section className="profile">
      <h1>👤 {state.student.name || 'Profil'}</h1>
      <form className="row" onSubmit={async (e) => { e.preventDefault(); setState(await api('/api/student', { name })); }}>
        <label htmlFor="p-name">Jméno</label>
        <input id="p-name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn btn-small">Uložit</button>
      </form>
      <div className="profile-stats">
        <div className="stat"><span className="stat-v">Lvl {state.level.index + 1}</span><span>{state.level.title}</span></div>
        <div className="stat"><span className="stat-v">{state.xp}</span><span>XP</span></div>
        <div className="stat"><span className="stat-v">{fmt(s.totalMinutes)}</span><span>odtrénováno celkem</span></div>
        <div className="stat"><span className="stat-v">{fmt(s.weekMinutes)}</span><span>tento týden</span></div>
        <div className="stat"><span className="stat-v">🔥 {s.streak}</span><span>dní v řadě (rekord {s.bestStreak})</span></div>
        <div className="stat"><span className="stat-v">{Object.keys(state.lessons).length}</span><span>lekcí</span></div>
        <div className="stat"><span className="stat-v">{Object.values(state.missions).filter((m) => m.completedAt).length}</span><span>misí</span></div>
        <div className="stat"><span className="stat-v">{state.bugdex.filter((b) => b.state === 'caught').length}</span><span>chycených bugů</span></div>
      </div>
      <h2>🏅 Odznaky</h2>
      <div className="badge-grid">
        {phases.map((p) => <Badge key={p.id} id={p.badge.id} name={p.badge.name} locked={!has(p.badge.id)} />)}
        <Badge id="regrese" name="Regrese!" locked={!has('regrese')} />
      </div>
      <h2>📈 Levely</h2>
      <ol className="levels">{state.levels.map((l, i) => <li key={l.title} className={i <= state.level.index ? 'reached' : ''}>{l.title} <span className="muted">{l.xp} XP</span></li>)}</ol>
      {state.finished && <Link className="btn btn-primary btn-big" to="/certifikat">🎓 Certifikát</Link>}
    </section>
  );
}
