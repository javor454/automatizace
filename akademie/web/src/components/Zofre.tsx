// Žofré — an old but wise chihuahua with glasses, senior QA at Barkleys (AK-W-01).
export type Mood = 'vita' | 'vysvetluje' | 'premysli' | 'varuje' | 'slavi' | 'unaveny';

const FUR = '#e2ae74';
const FUR_DARK = '#c98e52';
const MUZZLE = '#f6e0bf';
const INK = '#3a2c2a';

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'slavi') {
    return (
      <g stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round">
        <path d="M70 104 q8 -9 16 0" />
        <path d="M114 104 q8 -9 16 0" />
      </g>
    );
  }
  if (mood === 'unaveny') {
    return (
      <g>
        <ellipse cx="78" cy="104" rx="6" ry="3.5" fill={INK} />
        <ellipse cx="122" cy="104" rx="6" ry="3.5" fill={INK} />
        <path d="M68 100 h20 M112 100 h20" stroke={FUR_DARK} strokeWidth="5" strokeLinecap="round" />
      </g>
    );
  }
  const r = mood === 'varuje' ? 7.5 : 6.5;
  const dx = mood === 'premysli' ? 3 : 0;
  const dy = mood === 'premysli' ? -4 : 0;
  return (
    <g>
      <circle cx={78 + dx} cy={103 + dy} r={r} fill={INK} />
      <circle cx={122 + dx} cy={103 + dy} r={r} fill={INK} />
      <circle cx={80 + dx} cy={100 + dy} r="2" fill="#fff" />
      <circle cx={124 + dx} cy={100 + dy} r="2" fill="#fff" />
    </g>
  );
}

function Brows({ mood }: { mood: Mood }) {
  const common = { stroke: '#f3efe8', strokeWidth: 4, strokeLinecap: 'round' as const, fill: 'none' };
  if (mood === 'varuje') return <g {...common}><path d="M64 80 l22 8" /><path d="M136 80 l-22 8" /></g>;
  if (mood === 'premysli') return <g {...common}><path d="M64 84 q11 -6 22 -2" /><path d="M114 78 q11 -2 22 4" /></g>;
  if (mood === 'vysvetluje') return <g {...common}><path d="M64 82 q11 -8 22 -2" /><path d="M114 84 q11 -4 22 0" /></g>;
  return <g {...common}><path d="M65 84 q10 -5 20 0" /><path d="M115 84 q10 -5 20 0" /></g>;
}

function Mouth({ mood }: { mood: Mood }) {
  switch (mood) {
    case 'slavi':
      return <g><path d="M86 136 q14 18 28 0 z" fill="#7a2e2e" /><ellipse cx="100" cy="144" rx="7" ry="4" fill="#ef7f86" /></g>;
    case 'vysvetluje':
      return <g><ellipse cx="100" cy="139" rx="8" ry="6" fill="#7a2e2e" /><ellipse cx="100" cy="142" rx="5" ry="3" fill="#ef7f86" /></g>;
    case 'premysli':
      return <path d="M94 139 q8 -2 14 1" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />;
    case 'varuje':
      return <ellipse cx="100" cy="140" rx="4.5" ry="5" fill="#7a2e2e" />;
    case 'unaveny':
      return <path d="M90 139 q5 3 10 0 q5 -3 10 0" stroke={INK} strokeWidth="3" fill="none" strokeLinecap="round" />;
    default:
      return <path d="M88 135 q12 12 24 0" stroke={INK} strokeWidth="3.5" fill="none" strokeLinecap="round" />;
  }
}

function Extras({ mood }: { mood: Mood }) {
  if (mood === 'slavi') {
    return (
      <g>
        <path d="M100 18 l-20 42 h40 z" fill="#7b5cff" stroke={INK} strokeWidth="2" />
        <circle cx="100" cy="16" r="6" fill="#ffcf3f" />
        {[['#ff7a59', 30, 40], ['#2bb3a3', 168, 52], ['#ffcf3f', 22, 120], ['#7b5cff', 176, 128], ['#ff7a59', 160, 22]].map(([c, x, y], i) => (
          <rect key={i} x={Number(x)} y={Number(y)} width="8" height="8" rx="2" fill={String(c)} transform={`rotate(${i * 25} ${x} ${y})`} />
        ))}
      </g>
    );
  }
  if (mood === 'premysli') return <g><circle cx="160" cy="44" r="16" fill="#fff" stroke={INK} strokeWidth="2" /><text x="160" y="51" fontSize="20" textAnchor="middle" fontWeight="700" fill="#7b5cff">?</text><circle cx="144" cy="66" r="4" fill="#fff" stroke={INK} strokeWidth="1.5" /></g>;
  if (mood === 'varuje') return <g><circle cx="162" cy="46" r="15" fill="#ffcf3f" stroke={INK} strokeWidth="2" /><text x="162" y="53" fontSize="20" textAnchor="middle" fontWeight="800" fill={INK}>!</text></g>;
  if (mood === 'unaveny') return <text x="150" y="50" fontSize="18" fontWeight="700" fill="#7b5cff">z z</text>;
  if (mood === 'vysvetluje') {
    return (
      <g>
        <ellipse cx="160" cy="168" rx="13" ry="10" fill={FUR} stroke={FUR_DARK} strokeWidth="2" />
        <path d="M166 160 l14 -22" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      </g>
    );
  }
  return null;
}

export function Zofre({ mood = 'vita', size = 120, title = 'Žofré' }: { mood?: Mood; size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={`${title} (${mood})`} className={`zofre zofre-${mood}`}>
      <title>{title}</title>
      {/* ears */}
      <path d="M58 92 L22 22 L96 66 Z" fill={FUR} stroke={FUR_DARK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M60 82 L36 38 L84 66 Z" fill="#f4bfb1" />
      <path d="M142 92 L178 22 L104 66 Z" fill={FUR} stroke={FUR_DARK} strokeWidth="3" strokeLinejoin="round" />
      <path d="M140 82 L164 38 L116 66 Z" fill="#f4bfb1" />
      {/* head */}
      <ellipse cx="100" cy="112" rx="64" ry="56" fill={FUR} stroke={FUR_DARK} strokeWidth="3" />
      <ellipse cx="100" cy="134" rx="34" ry="24" fill={MUZZLE} />
      {/* grey hairs: he is old */}
      <path d="M86 150 l-4 6 M100 154 v7 M114 150 l4 6" stroke="#f3efe8" strokeWidth="2.5" strokeLinecap="round" />
      <Eyes mood={mood} />
      <Brows mood={mood} />
      {/* glasses */}
      <g stroke={INK} strokeWidth="4" fill="rgba(255,255,255,0.22)">
        <circle cx="78" cy="103" r="17" />
        <circle cx="122" cy="103" r="17" />
      </g>
      <path d="M95 101 q5 -4 10 0" stroke={INK} strokeWidth="4" fill="none" />
      <path d="M61 100 l-16 -6 M139 100 l16 -6" stroke={INK} strokeWidth="3" />
      {/* nose */}
      <ellipse cx="100" cy="125" rx="8" ry="6" fill={INK} />
      <ellipse cx="97" cy="123" rx="2.5" ry="1.5" fill="#fff" opacity="0.7" />
      <Mouth mood={mood} />
      {/* collar with a gold Barkleys tag */}
      <path d="M52 158 q48 26 96 0" stroke="#0b2545" strokeWidth="9" fill="none" strokeLinecap="round" />
      <circle cx="100" cy="176" r="8" fill="#c9a227" stroke="#8a6d10" strokeWidth="2" />
      <text x="100" y="180" fontSize="9" textAnchor="middle" fontWeight="700" fill="#0b2545">B</text>
      <Extras mood={mood} />
    </svg>
  );
}

export function ZofreSays({ mood = 'vysvetluje', children }: { mood?: Mood; children: React.ReactNode }) {
  return (
    <div className="zofre-says">
      <Zofre mood={mood} size={92} />
      <div className="bubble">{children}</div>
    </div>
  );
}
