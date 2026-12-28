// Phase badges in the spirit of gym badges (AK-GAM-03): each phase has its own colours and emblem.
const STYLES: Record<string, { a: string; b: string; emblem: string }> = {
  'zvedavy-cumak': { a: '#ffb36b', b: '#ff7a59', emblem: '🧭' },
  'mistr-dilny': { a: '#9aa7b8', b: '#5c6b80', emblem: '🛠️' },
  reziserka: { a: '#ff8fb1', b: '#d6336c', emblem: '🎬' },
  lustitelka: { a: '#8fd3ff', b: '#1c7ed6', emblem: '📖' },
  stoparka: { a: '#8ce99a', b: '#2b8a3e', emblem: '🔍' },
  strazkyne: { a: '#ffe066', b: '#e67700', emblem: '✅' },
  detektivka: { a: '#b197fc', b: '#5f3dc4', emblem: '🕵️' },
  architektka: { a: '#99e9f2', b: '#0c8599', emblem: '🗂️' },
  'elitni-trenerka': { a: '#ffa8a8', b: '#c92a2a', emblem: '🚀' },
  profesionalka: { a: '#ffd43b', b: '#c9a227', emblem: '🏆' },
  'krotitelka-ai': { a: '#d0bfff', b: '#7b5cff', emblem: '🤖' },
  regrese: { a: '#c3fae8', b: '#087f5b', emblem: '🔁' },
};

export function Badge({ id, name, locked = false, size = 96 }: { id: string; name: string; locked?: boolean; size?: number }) {
  const s = STYLES[id] ?? { a: '#ddd', b: '#999', emblem: '⭐' };
  const gid = `g-${id}`;
  return (
    <figure className={`badge-fig ${locked ? 'locked' : ''}`} style={{ width: size }}>
      <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={`Odznak ${name}${locked ? ' (zatím nezískán)' : ''}`}>
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={locked ? '#e5e5e5' : s.a} />
            <stop offset="1" stopColor={locked ? '#bdbdbd' : s.b} />
          </linearGradient>
        </defs>
        <path d="M30 70 L22 98 L36 90 L44 100 L48 72 Z M70 70 L78 98 L64 90 L56 100 L52 72 Z" fill={locked ? '#ccc' : s.b} opacity="0.85" />
        <polygon points="50,4 88,26 88,70 50,92 12,70 12,26" fill={`url(#${gid})`} stroke={locked ? '#aaa' : '#fff'} strokeWidth="4" />
        <polygon points="50,14 79,31 79,65 50,82 21,65 21,31" fill="none" stroke="rgba(255,255,255,0.6)" strokeWidth="2" />
        <text x="50" y="60" textAnchor="middle" fontSize="30" opacity={locked ? 0.35 : 1}>{locked ? '❔' : s.emblem}</text>
      </svg>
      <figcaption>{name}</figcaption>
    </figure>
  );
}
