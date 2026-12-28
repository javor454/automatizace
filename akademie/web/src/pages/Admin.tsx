// Certificate (AK-FIN-*) and Jirkův panel (AK-ADM-*).
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { Zofre } from '../components/Zofre';
import { Badge } from '../components/Badge';

export function CertificatePage() {
  const { state, phases } = useStore();
  if (!state) return null;
  if (!state.finished) {
    return <div className="center-msg"><Zofre mood="premysli" size={140} /><p>Certifikát čeká v cíli výletu. Ještě kousek! 🗺️</p><Link to="/">Zpět na mapu</Link></div>;
  }
  const origin = state.student.githubUser ? `https://github.com/${state.student.githubUser}/${state.upstream.repo}` : '';
  const report = state.student.githubUser ? `https://${state.student.githubUser.toLowerCase()}.github.io/${state.upstream.repo}/` : '';
  const hours = Math.round(state.stats.totalMinutes / 6) / 10;
  return (
    <section className="certificate-wrap">
      <div className="certificate">
        <div className="cert-top">🐾 Akademie automatizace · Barkleys</div>
        <h1>Certifikát</h1>
        <p className="cert-sub">potvrzujeme, že</p>
        <p className="cert-name">{state.student.name}</p>
        <p className="cert-text">úspěšně absolvovala kurz automatizace testů s Playwrightem: od nahrávání testů přes lokátory, ověřování a Page Object až po API testy, CI pipeline a práci s AI.</p>
        <div className="cert-stats">
          <span>⏱️ {hours} h tréninku</span>
          <span>🏅 {state.badges.length} odznaků</span>
          <span>🐛 {state.bugdex.filter((b) => b.state === 'caught').length} chycených bugů</span>
          <span>📚 {Object.keys(state.lessons).length} lekcí</span>
        </div>
        <div className="cert-badges">{phases.map((p) => <Badge key={p.id} id={p.badge.id} name={p.badge.name} size={56} locked={!state.badges.some((b) => b.id === p.badge.id)} />)}</div>
        {origin && <p className="cert-links">Portfolio: {origin}<br />Report: {report}</p>}
        <div className="cert-sign">
          <div><Zofre mood="slavi" size={80} /><span>🐾 Žofré, senior QA engineer, Barkleys</span></div>
          <div><span>{new Date(state.finished).toLocaleDateString('cs-CZ')}</span></div>
        </div>
      </div>
      <button type="button" className="btn btn-primary no-print" onClick={() => window.print()}>🖨️ Uložit jako PDF</button>
    </section>
  );
}

type Overview = {
  student: { name: string; githubUser: string }; unlockedPhase: number; xp: number;
  stats: { totalMinutes: number; streak: number; weekMinutes: number };
  lessons: number; missions: { id: string; done: boolean; parts: string[] }[];
  bugs: { id: string; phase: number; name: string; state: string }[];
  b21Triggered: boolean; lastXp: { at: string; amount: number; reason: string }[]; barkleys: string;
};

export function JirkaPage() {
  const { phases, toast } = useStore();
  const [pin, setPin] = useState(() => sessionStorage.getItem('jirka-pin') ?? '');
  const [ok, setOk] = useState(false);
  const [data, setData] = useState<Overview | null>(null);
  const [selftest, setSelftest] = useState<{ name: string; ok: boolean }[] | null>(null);
  const headers = { 'x-jirka-pin': pin };
  const load = async () => setData(await api<Overview>('/api/jirka/overview', undefined, { headers }));
  const call = async (path: string, body: unknown) => { await api(path, body, { headers }); await load(); toast('Hotovo.'); };

  useEffect(() => { if (pin) api('/api/jirka/login', { pin }).then(() => { setOk(true); load(); }).catch(() => setOk(false)); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ok) {
    return (
      <form className="jirka-login" onSubmit={async (e) => {
        e.preventDefault();
        try { await api('/api/jirka/login', { pin }); sessionStorage.setItem('jirka-pin', pin); setOk(true); load(); } catch { toast('Špatný PIN.', 'error'); }
      }}>
        <h1>🔐 Jirkův panel</h1>
        <label htmlFor="pin">PIN</label>
        <input id="pin" type="password" value={pin} onChange={(e) => setPin(e.target.value)} />
        <button className="btn btn-primary">Vstoupit</button>
      </form>
    );
  }
  if (!data) return null;
  return (
    <section className="jirka">
      <h1>🔧 Jirkův panel</h1>
      <div className="profile-stats">
        <div className="stat"><span className="stat-v">{data.student.name || '—'}</span><span>{data.student.githubUser || 'bez GitHubu'}</span></div>
        <div className="stat"><span className="stat-v">Fáze {data.unlockedPhase}</span><span>{phases[data.unlockedPhase]?.title}</span></div>
        <div className="stat"><span className="stat-v">{Math.round(data.stats.totalMinutes / 60 * 10) / 10} h</span><span>celkem · týden {data.stats.weekMinutes} min</span></div>
        <div className="stat"><span className="stat-v">🔥 {data.stats.streak}</span><span>série</span></div>
        <div className="stat"><span className="stat-v">{data.xp}</span><span>XP · {data.lessons} lekcí</span></div>
        <div className="stat"><span className="stat-v">{data.barkleys}</span><span>Barkleys</span></div>
      </div>
      <h2>Fáze</h2>
      <div className="row wrap">
        {phases.map((p) => (
          <span key={p.id} className="jirka-phase">
            {p.emoji} {p.id}
            <button type="button" className="btn btn-small" onClick={() => call('/api/jirka/unlock', { phase: p.id })}>Odemknout</button>
            <button type="button" className="btn btn-small" onClick={() => call('/api/jirka/complete-phase', { phase: p.id })}>Splnit</button>
          </span>
        ))}
      </div>
      <h2>Bugy</h2>
      <table className="jirka-bugs">
        <thead><tr><th>ID</th><th>Fáze</th><th>Název</th><th>Stav</th><th /></tr></thead>
        <tbody>
          {data.bugs.map((b) => (
            <tr key={b.id}><td>{b.id}</td><td>{b.phase}</td><td>{b.name}</td><td>{b.state}</td>
              <td><button type="button" className="btn btn-small" onClick={() => call('/api/jirka/bug', { id: b.id, caught: b.state !== 'caught' })}>{b.state === 'caught' ? 'Vrátit' : 'Označit jako chycený'}</button></td></tr>
          ))}
        </tbody>
      </table>
      <p><label><input type="checkbox" checked={data.b21Triggered} onChange={(e) => call('/api/jirka/b21', { on: e.target.checked })} /> B21 nasazen (vizuální regrese)</label></p>
      <h2>Ostatní</h2>
      <div className="row wrap">
        <button type="button" className="btn" onClick={() => call('/api/jirka/xp', { amount: 100 })}>+100 XP</button>
        <button type="button" className="btn" onClick={async () => setSelftest((await api<{ checks: { name: string; ok: boolean }[] }>('/api/jirka/selftest', undefined, { headers })).checks)}>Self-test</button>
        <button type="button" className="btn" onClick={() => call('/api/jirka/backup', {})}>Záloha postupu</button>
        <button type="button" className="btn btn-danger" onClick={() => { const c = prompt('Napiš RESET pro smazání celého postupu (záloha se udělá automaticky):'); if (c) call('/api/jirka/reset', { confirm: c }); }}>Resetovat postup</button>
      </div>
      {selftest && <ul>{selftest.map((c) => <li key={c.name}>{c.ok ? '✅' : '❌'} {c.name}</li>)}</ul>}
      <h2>Poslední XP</h2>
      <ul>{data.lastXp.map((x, i) => <li key={i}>{new Date(x.at).toLocaleString('cs-CZ')}: +{x.amount} {x.reason}</li>)}</ul>
      <h2>Mise</h2>
      <ul>{data.missions.map((m) => <li key={m.id}>{m.done ? '✅' : '⏳'} {m.id} ({m.parts.join(', ')})</li>)}</ul>
    </section>
  );
}
