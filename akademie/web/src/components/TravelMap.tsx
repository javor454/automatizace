// Illustrated travel map (AK-UI-02): one destination per phase plus the finish.
import { useNavigate } from 'react-router';
import type { AppState, Phase } from '../lib/api';
import { phaseDone } from '../lib/store';
import { Zofre } from './Zofre';

const POINTS: [number, number][] = [
  [110, 560], [250, 430], [410, 545], [560, 430], [520, 270], [680, 185],
  [830, 300], [965, 195], [1090, 325], [985, 470], [830, 565], [1090, 600],
];

function pathThrough(points: [number, number][]) {
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    const cx = (x0 + x1) / 2 + (i % 2 ? 40 : -40);
    const cy = (y0 + y1) / 2 + (i % 2 ? -30 : 30);
    d += ` Q ${cx} ${cy} ${x1} ${y1}`;
  }
  return d;
}

function Scenery() {
  return (
    <g aria-hidden="true">
      <rect width="1200" height="700" fill="#fdf3e1" />
      {/* sea */}
      <path d="M0 620 Q 200 590 330 640 T 700 650 L 700 700 L 0 700 Z" fill="#9fd8e6" />
      <path d="M40 650 q15 -8 30 0 M120 665 q15 -8 30 0 M240 655 q15 -8 30 0" stroke="#fff" strokeWidth="3" fill="none" />
      {/* volcano */}
      <path d="M170 400 L240 300 L270 300 L340 400 Z" fill="#b98b6b" />
      <path d="M240 300 q15 -30 30 0" fill="#ff7a59" />
      <circle cx="262" cy="270" r="12" fill="#e9e2d8" /><circle cx="280" cy="250" r="9" fill="#efe9e1" />
      {/* forest */}
      {[[450, 260], [480, 230], [585, 250], [560, 300], [470, 300]].map(([x, y], i) => (
        <g key={i}><path d={`M${x} ${y} l18 -40 l18 40 z`} fill="#4fae6f" /><rect x={x + 15} y={y} width="6" height="10" fill="#8a5a3b" /></g>
      ))}
      {/* tower */}
      <rect x="700" y="105" width="30" height="60" fill="#cfc2b0" /><path d="M694 105 h42 l-21 -22 z" fill="#ff7a59" />
      {/* mountains */}
      <path d="M880 230 L940 120 L1000 230 Z M950 230 L1020 100 L1090 230 Z" fill="#a7b4c7" />
      <path d="M940 120 l-14 26 h28 z M1020 100 l-16 30 h32 z" fill="#fff" />
      {/* rocket */}
      <path d="M1130 300 q12 -40 24 0 v40 h-24 z" fill="#e9eef5" stroke="#7b5cff" strokeWidth="3" />
      <circle cx="1142" cy="310" r="6" fill="#9fd8e6" />
      {/* gallery & lab */}
      <rect x="1010" y="500" width="70" height="40" fill="#fff" stroke="#c9a227" strokeWidth="3" />
      <path d="M1005 500 h80 l-40 -24 z" fill="#c9a227" />
      <rect x="760" y="590" width="50" height="34" rx="6" fill="#d9ccff" />
      {/* clouds */}
      <g fill="#fff" opacity="0.9"><ellipse cx="380" cy="120" rx="50" ry="18" /><ellipse cx="410" cy="105" rx="30" ry="16" /><ellipse cx="820" cy="80" rx="40" ry="14" /></g>
    </g>
  );
}

export function TravelMap({ phases, state }: { phases: Phase[]; state: AppState }) {
  const navigate = useNavigate();
  const d = pathThrough(POINTS);
  const doneCount = phases.filter((p) => phaseDone(state, p)).length;
  const current = Math.min(state.unlockedPhase, phases.length - 1);

  const stops = [...phases.map((p) => ({ key: `p${p.id}`, label: p.destination, emoji: p.emoji, phase: p })), { key: 'fin', label: 'Cíl: Barkleys HQ', emoji: '🎓', phase: null }];

  return (
    <svg viewBox="0 0 1200 700" className="travel-map" role="group" aria-label="Mapa výletu">
      <Scenery />
      <path d={d} stroke="#c9b79c" strokeWidth="8" fill="none" strokeDasharray="2 18" strokeLinecap="round" />
      <path d={pathThrough(POINTS.slice(0, doneCount + 1))} stroke="#ff7a59" strokeWidth="8" fill="none" strokeLinecap="round" />
      {stops.map((stop, i) => {
        const [x, y] = POINTS[i];
        const isFinish = stop.phase === null;
        const done = stop.phase ? phaseDone(state, stop.phase) : !!state.finished;
        const locked = isFinish ? !state.finished : stop.phase!.id > state.unlockedPhase;
        const isCurrent = !isFinish && stop.phase!.id === current && !done;
        const go = () => { if (!locked) navigate(isFinish ? '/certifikat' : `/faze/${stop.phase!.id}`); };
        return (
          <g
            key={stop.key}
            className={`stop ${locked ? 'stop-locked' : ''} ${done ? 'stop-done' : ''} ${isCurrent ? 'stop-current' : ''}`}
            transform={`translate(${x} ${y})`}
            role="link"
            tabIndex={locked ? -1 : 0}
            aria-label={`${stop.label}${locked ? ' (zamčeno)' : done ? ' (hotovo)' : isCurrent ? ' (aktuální)' : ''}`}
            aria-disabled={locked}
            onClick={go}
            onKeyDown={(e) => { if (e.key === 'Enter') go(); }}
          >
            {isCurrent && <circle r="46" className="pulse" />}
            <circle r="34" className="stop-circle" />
            <text y="12" textAnchor="middle" fontSize="32">{locked ? '🔒' : stop.emoji}</text>
            {done && <text x="26" y="-22" fontSize="22">🏅</text>}
            <rect x="-78" y="44" width="156" height="26" rx="13" className="stop-label-bg" />
            <text y="62" textAnchor="middle" className="stop-label">{stop.label}</text>
            {isCurrent && <g transform="translate(-35 -120)"><Zofre mood="vita" size={70} /></g>}
          </g>
        );
      })}
    </svg>
  );
}
