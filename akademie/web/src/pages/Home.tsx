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
    <>Manuální testování umíš. To je skvělý základ. Já tě naučím, jak testy proklikávat <strong>automaticky</strong>, s nástrojem Playwright.</>,
    <>Půjdeme spolu na výlet. Každá destinace na mapě je jedna dovednost. Za každou dostaneš <strong>odznak</strong> a za každý chycený bug zápis do <strong>Bugdexu</strong>. Chyť je všechny!</>,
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
      <TravelMap phases={phases} state={state} />
      {sniff && <SniffResult result={sniff} />}
    </section>
  );
}
