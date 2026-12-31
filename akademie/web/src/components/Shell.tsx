import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import confetti from 'canvas-confetti';
import { api } from '../lib/api';
import { useStore } from '../lib/store';
import { play } from '../lib/sound';
import { Zofre, type Mood } from './Zofre';

const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

function TrainingBar() {
  const { state, setState } = useStore();
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30_000); return () => clearInterval(t); }, []);
  if (!state) return null;
  const { stats, level } = state;
  const running = stats.running && stats.currentStart;
  const sessionMin = running ? Math.round((Date.now() - Date.parse(stats.currentStart!)) / 60000) : 0;
  const span = (level.nextXp ?? level.xp) - level.currentXp || 1;
  const pct = level.nextXp ? Math.min(100, ((level.xp - level.currentXp) / span) * 100) : 100;
  const bugs = state.bugdex.filter((b) => b.state === 'caught').length;

  return (
    <div className="training-bar" aria-label="Trénink">
      <div className="tb-timer">
        {running ? (
          <>
            <span className="tb-live">● Trénink {fmtMinutes(sessionMin)}</span>
            <button type="button" className="btn btn-small" onClick={async () => setState(await api('/api/training/stop', {}))}>Ukončit</button>
          </>
        ) : (
          <button type="button" className="btn btn-small btn-primary" onClick={async () => { play('click'); setState(await api('/api/training/start', {})); }}>▶ Začít trénink</button>
        )}
      </div>
      <div className="tb-level" title={`${level.xp} XP`}>
        <span className="tb-title">Lvl {level.index + 1} · {level.title}</span>
        <span className="xp-bar"><span style={{ width: `${pct}%` }} /></span>
        <span className="tb-xp">{level.xp}{level.nextXp ? ` / ${level.nextXp}` : ''} XP</span>
      </div>
      <span className="tb-streak" title="Dny v řadě s tréninkem aspoň 15 minut">🔥 {stats.streak} {stats.streak === 1 ? 'den' : stats.streak >= 2 && stats.streak <= 4 ? 'dny' : 'dní'}</span>
      <span className="tb-hours" title="Odtrénováno celkem">⏱️ {fmtMinutes(stats.totalMinutes)}</span>
      <NavLink to="/bugdex" className="tb-bugs" title="Bugdex">🐛 {bugs}/{state.bugdex.length}</NavLink>
    </div>
  );
}

function BarkleysPill() {
  const { state, toast } = useStore();
  if (!state) return null;
  const up = state.barkleys === 'running' || state.barkleys === 'foreign';
  const label = { running: 'běží', foreign: 'běží', starting: 'startuje…', stopped: 'neběží', verifying: 'Žofré čmuchá…' }[state.barkleys] ?? state.barkleys;
  return (
    <div className="barkleys-pill">
      <span className={`dot ${up ? 'up' : state.barkleys === 'verifying' ? 'busy' : 'down'}`} aria-hidden="true" />
      <span>Barkleys: {label} {up ? '🟢' : state.barkleys === 'stopped' ? '🔴' : '🟡'}</span>
      <a className="btn btn-small" href={state.barkleysUrl} target="_blank" rel="noreferrer">Otevřít Barkleys</a>
      <button type="button" className="btn btn-small" onClick={async () => { await api('/api/barkleys/restart', {}); toast('Barkleys restartován.'); }}>Restartovat</button>
      <button type="button" className="btn btn-small" onClick={async () => { await api('/api/barkleys/reset', {}); toast('Data Barkleys jsou zase jako nová.'); }}>Resetovat data</button>
    </div>
  );
}

const TIPS: [RegExp, string][] = [
  [/^\/$/, 'Klikni na blikající destinaci na mapě. Tam pokračuje tvůj výlet.'],
  [/^\/faze/, 'Projdi lekce postupně. Mise se odemkne, až budeš mít všechny hotové.'],
  [/^\/lekce/, 'Nespěchej. Když něčemu nerozumíš, klikni na „Zeptej se Žofrého“.'],
  [/^\/mise/, 'Mise ověřuju automaticky. Když něco nevyjde, ukážu ti, co přesně chybí.'],
  [/^\/bugdex/, 'Bug je chycený, až na něj napíšeš test. Ruční hlášení nechá aspoň stopu 🐾.'],
  [/^\/zadani/, 'Tohle je zadání od produktu. Co se chová jinak, než je tu napsané, je bug.'],
  [/^\/profil/, 'Tady vidíš všechno, co už máš za sebou. Jsem na tebe pyšný. 🐾'],
  [/^\/slovnicek/, 'Každé nové slovo tu najdeš vysvětlené jednou větou.'],
];

function ZofreCorner({ mood }: { mood: Mood }) {
  const location = useLocation();
  const [open, setOpen] = useState(true);
  const tip = TIPS.find(([re]) => re.test(location.pathname))?.[1];
  // Show the tip briefly on each page, then get out of the way of the content.
  useEffect(() => { setOpen(true); const t = setTimeout(() => setOpen(false), 9000); return () => clearTimeout(t); }, [location.pathname]);
  return (
    <div className="zofre-corner">
      {open && tip && <div className="bubble corner-bubble" role="note">{tip}<button type="button" aria-label="Zavřít radu" onClick={() => setOpen(false)}>×</button></div>}
      <button type="button" className="zofre-btn" onClick={() => setOpen((o) => !o)} aria-label="Žofré"><Zofre mood={mood} size={96} /></button>
    </div>
  );
}

const CELEBRATION_TEXT: Record<string, (c: any) => { title: string; text: string; mood: Mood; sound: Parameters<typeof play>[0] }> = {
  badge: (c) => ({ title: `Nový odznak: ${c.badge.name}! 🏅`, text: c.badge.id === 'regrese' ? 'Tvůj starší test chytil nový bug. Přesně proto se staré testy nechávají běžet!' : 'Destinace splněná. Na mapě se odemkla další.', mood: 'slavi', sound: 'badge' }),
  level: (c) => ({ title: `Level ${c.level}: ${c.title}! ⭐`, text: 'Postupuješ jako raketa. Haf!', mood: 'slavi', sound: 'level' }),
  bug: (c) => ({ title: `Chycen bug: ${c.name}! 🐛🫙`, text: 'Vývojáři Barkleys bug opravili díky tvému testu. Při dalším běhu bude test zelený.', mood: 'slavi', sound: 'bug' }),
  mission: (c) => ({ title: 'Mise splněna! 🎉', text: c.missionId === 'M0' ? 'Skvělý start! Na mapě se odemkla další destinace.' : 'Ulož postup: commit a push přes Source Control ve VS Code, ať to máš i v portfoliu.', mood: 'slavi', sound: 'success' }),
  hours: (c) => ({ title: `${c.hours} h odtrénováno! ⏱️`, text: 'Každá hodina se počítá. Klidně si dej pauzu, zasloužíš si ji.', mood: 'slavi', sound: 'badge' }),
  finish: () => ({ title: 'Jsi v cíli! 🎓🏁', text: 'Dojela jsi celý výlet až do Barkleys HQ. Žofré ti předává certifikát. Najdeš ho na mapě v cíli.', mood: 'slavi', sound: 'level' }),
  deploy: (c) => ({ title: 'Nová verze Barkleys 🚀', text: c.text, mood: 'varuje', sound: 'click' }),
};

function Celebrations() {
  const { celebrations, dismissCelebration } = useStore();
  const c = celebrations[0];
  useEffect(() => {
    if (!c) return;
    const info = CELEBRATION_TEXT[c.kind]?.(c);
    if (info) play(info.sound);
    if (c.kind !== 'deploy' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      confetti({ particleCount: c.kind === 'level' ? 220 : 120, spread: 90, origin: { y: 0.6 } });
    }
  }, [c]);
  if (!c) return null;
  const info = CELEBRATION_TEXT[c.kind]?.(c);
  if (!info) { dismissCelebration(); return null; }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="celebration-title">
      <div className={`celebration celebration-${c.kind}`}>
        <Zofre mood={info.mood} size={150} />
        <h2 id="celebration-title">{info.title}</h2>
        <p>{info.text}</p>
        <button type="button" className="btn btn-primary" onClick={dismissCelebration} autoFocus>Pokračovat</button>
      </div>
    </div>
  );
}

function BusyOverlay() {
  const { run } = useStore();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setBusy((e as CustomEvent).detail);
    window.addEventListener('akademie:busy', on);
    return () => window.removeEventListener('akademie:busy', on);
  }, []);
  if (!busy) return null;
  const tests = run.log.filter((l) => l.phase === 'test').slice(-6);
  const label = [...run.log].reverse().find((l) => l.phase === 'start')?.label ?? 'Pracuji…';
  return (
    <div className="overlay" role="status" aria-live="polite">
      <div className="busy">
        <div className="sniffing"><Zofre mood="premysli" size={130} /><span className="paws">🐾 🐾 🐾</span></div>
        <h2>Žofré čmuchá… 🐾</h2>
        <p className="muted">{label}. Barkleys je na chvíli nedostupná.</p>
        <ul className="busy-log">{tests.map((t, i) => <li key={i}>{t.ok ? '✅' : '❌'} {t.title}</li>)}</ul>
      </div>
    </div>
  );
}

function Toasts() {
  const { toasts } = useStore();
  return <div className="toasts" role="status">{toasts.map((t) => <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>)}</div>;
}

export function Shell() {
  const { state, setState, celebrations, run } = useStore();
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), 10 * 60_000);
    let last = 0;
    const onActivity = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), 10 * 60_000);
      if (Date.now() - last > 60_000) { last = Date.now(); api('/api/activity', {}).catch(() => {}); }
    };
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);
    return () => { window.removeEventListener('pointerdown', onActivity); window.removeEventListener('keydown', onActivity); clearTimeout(timer); };
  }, []);
  const lastEnd = [...run.log].reverse().find((l) => l.phase === 'end');
  const failedRun = !!lastEnd && (lastEnd.passed ?? 0) < (lastEnd.total ?? 0);
  const mood: Mood = celebrations.length ? 'slavi' : failedRun ? 'premysli' : idle ? 'unaveny' : 'vita';

  return (
    <div className="app">
      <header className="top">
        <NavLink to="/" className="brand">🐾 Akademie <span>automatizace</span></NavLink>
        <nav aria-label="Hlavní navigace" className="main-nav">
          <NavLink to="/" end>🗺️ Mapa</NavLink>
          <NavLink to="/bugdex">🐛 Bugdex</NavLink>
          <NavLink to="/zadani">📋 Zadání</NavLink>
          <NavLink to="/slovnicek">📖 Slovníček</NavLink>
          <NavLink to="/profil">👤 Profil</NavLink>
        </nav>
        <button type="button" className="btn btn-small sound-toggle" aria-label={state?.settings.sound ? 'Vypnout zvuky' : 'Zapnout zvuky'}
          onClick={async () => setState(await api('/api/settings', { sound: !state?.settings.sound }))}>{state?.settings.sound ? '🔊' : '🔇'}</button>
      </header>
      <div className="subbar"><TrainingBar /><BarkleysPill /></div>
      <main className="page"><Outlet /></main>
      <ZofreCorner mood={mood} />
      <Celebrations />
      <BusyOverlay />
      <Toasts />
    </div>
  );
}
