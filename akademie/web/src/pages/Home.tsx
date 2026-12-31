import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { api } from '../lib/api';
import { phaseDone, useBusy, useStore } from '../lib/store';
import { TravelMap } from '../components/TravelMap';
import { Zofre, ZofreSays } from '../components/Zofre';
import { SniffResult, type Sniff } from '../components/SniffResult';
import { play } from '../lib/sound';

export function WelcomePage() {
  const { state, setState } = useStore();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state?.student.name ?? '');
  const bubbles = [
    <>Haf! Já jsem <strong>Žofré</strong>. Jsem stará, ale moudrá čivava a už spoustu let dělám senior QA v bance <strong>Barkleys</strong>. 🐾</>,
    <>Manuální testování umíš. To je skvělý základ. Já tě naučím psát <strong>automatické testy</strong>: krátké návody, podle kterých za tebe <strong>počítač sám</strong> otevře aplikaci, klikne, vyplní formulář a zkontroluje výsledek. Nástroji se říká Playwright.</>,
    <>Půjdeme spolu na výlet po <strong>mapě</strong>. Každá destinace je jedna dovednost: pár krátkých lekcí a na konci mise. Za každou destinaci dostaneš <strong>odznak</strong> a za každý chycený bug zápis do <strong>Bugdexu</strong>. Začneš na první destinaci <strong>Pelíšek</strong>, ostatní se postupně odemknou.</>,
    <>Žádný spěch a žádné termíny. Trénuj, kdy chceš. Já hlídám, kolik už máš odtrénováno. Jak ti mám říkat?</>,
  ];
  const finish = async () => {
    setState(await api('/api/student', { name, welcomed: true }));
    play('success');
    navigate('/');
  };
  return (
    <section className="welcome">
      <Zofre mood={step === 3 ? 'vysvetluje' : 'vita'} size={200} />
      <div className="bubble welcome-bubble" aria-live="polite">{bubbles[step]}</div>
      {step < 3 ? (
        <button type="button" className="btn btn-primary btn-big" onClick={() => { play('click'); setStep(step + 1); }}>Pokračovat →</button>
      ) : (
        <form className="welcome-name" onSubmit={(e) => { e.preventDefault(); if (name.trim()) finish(); }}>
          <label htmlFor="student-name">Tvoje jméno</label>
          <input id="student-name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          <button className="btn btn-primary btn-big" disabled={!name.trim()}>Vyrážíme na výlet! 🗺️</button>
        </form>
      )}
    </section>
  );
}

export function MapPage() {
  const { state, phases, setState } = useStore();
  const { busy, wrap } = useBusy();
  const [sniff, setSniff] = useState<Sniff | null>(null);
  if (!state || !phases.length) return null;
  const current = phases.find((p) => p.id === state.unlockedPhase) ?? phases[phases.length - 1];
  const doneAll = phases.every((p) => phaseDone(state, p));
  const firstVisit = Object.keys(state.lessons).length === 0;
  const nextLesson = current.lessons.find((l) => !state.lessons[l.id]);

  return (
    <section>
      <div className="map-head">
        <div>
          <h1>Ahoj{state.student.name ? `, ${state.student.name}` : ''}! 👋</h1>
          {state.stats.welcomeBack && <p className="welcome-back">Vítej zpátky! Začínáme novou sérii. Tvůj rekord je {state.stats.bestStreak} dní. 🔥</p>}
          {!state.stats.running && (
            <ZofreSays mood="vita">
              Jdeme trénovat? <button type="button" className="btn btn-primary btn-small" onClick={async () => setState(await api('/api/training/start', {}))}>▶ Začít trénink</button>
            </ZofreSays>
          )}
        </div>
        <div className="map-actions">
          {!doneAll && <Link className="btn btn-primary btn-big" to={`/faze/${current.id}`}>Pokračovat: {current.emoji} {current.destination}</Link>}
          {doneAll && <Link className="btn btn-primary btn-big" to="/certifikat">🎓 Certifikát</Link>}
          <button type="button" className="btn btn-sniff" disabled={busy} onClick={() => wrap(async () => setSniff(await api<Sniff>('/api/sniff', {})))}>🐾 Pustit Žofrého čmuchat</button>
        </div>
      </div>
      {firstVisit && (
        <div className="first-steps" role="note">
          <span className="first-steps-arrow" aria-hidden="true">👇</span>
          <div>
            <strong>Tady začíná tvůj výlet.</strong> Klikni na blikající destinaci <strong>🧭 Pelíšek</strong> vlevo dole na mapě,
            nebo rovnou spusť první lekci. Každá lekce trvá asi půl hodiny.
          </div>
          <Link className="btn btn-primary btn-big" to="/lekce/0.1">▶ Začít první lekci</Link>
        </div>
      )}
      {!firstVisit && nextLesson && <p className="next-hint">Další na řadě: <Link to={`/lekce/${nextLesson.id}`}>{nextLesson.id} {nextLesson.title}</Link></p>}
      <TravelMap phases={phases} state={state} />
      {sniff && <SniffResult result={sniff} />}
    </section>
  );
}
