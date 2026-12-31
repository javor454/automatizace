// Hands-on widgets: LocatorLab, Terminal, Animation.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { useExercise } from '../lib/lesson';
import { play } from '../lib/sound';

export function LocatorLab({ id, page = '/prehled', as = 'poradce', task, expectCount = 1, expectText, placeholder }: {
  id: string; page?: string; as?: string; task: string; expectCount?: number; expectText?: string; placeholder?: string;
}) {
  const ex = useExercise(`lab-${id}`);
  const [source, setSource] = useState('');
  const [result, setResult] = useState<{ count: number; texts: string[]; image: string } | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const run = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const r = await api<{ count: number; texts: string[]; image: string }>('/api/locator-lab', { source, page, as });
      setResult(r);
      const textOk = !expectText || (r.texts[0] ?? '').includes(expectText);
      if (r.count === expectCount && textOk) ex.complete(true);
      else play('oops');
    } catch (err) {
      setError((err as Error).message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const verdict = result && (result.count === 0
    ? 'Nenašla jsem nic. Zkontroluj text a roli.'
    : result.count > expectCount
      ? `Našla jsem ${result.count} prvky. To je moc, Playwright by nevěděl, který použít. Zkus lokátor zpřesnit.`
      : expectText && !(result.texts[0] ?? '').includes(expectText)
        ? `Našla jsem prvek „${result.texts[0]}“, ale hledáme jiný.`
        : 'Přesně tak! 🎯');

  return (
    <div className="exercise locator-lab">
      <div className="ex-head"><span className="ex-kind">🎯 Lokátorová laboratoř</span>{ex.done && <span className="ex-done">✓ splněno</span>}</div>
      <p><strong>{task}</strong></p>
      <p className="muted">Stránka Barkleys: <code>{page}</code> (přihlášen/a jako <code>{as}</code>)</p>
      <form onSubmit={run} className="lab-form">
        <label htmlFor={`lab-${id}`} className="sr-only">Lokátor</label>
        <input id={`lab-${id}`} value={source} onChange={(e) => setSource(e.target.value)} placeholder={placeholder ?? "page.getByRole('button', { name: 'Uložit' })"} spellCheck={false} />
        <button className="btn btn-primary" disabled={loading || !source.trim()}>{loading ? 'Hledám…' : 'Vyzkoušet'}</button>
      </form>
      {error && <p className="lab-error" role="alert">🤔 {error}</p>}
      {result && (
        <div className="lab-result">
          <p className={result.count === expectCount ? 'lab-count ok' : 'lab-count'}>Nalezeno: <strong>{result.count}</strong> · {verdict}</p>
          <img src={`data:image/png;base64,${result.image}`} alt="Barkleys se zvýrazněnými nalezenými prvky" />
        </div>
      )}
    </div>
  );
}

// ---------- Terminal ----------

type Dir = { [name: string]: Dir | string };
const HOME = '/Users/ty';
const DEFAULT_FS: Dir = {
  Users: { ty: {
    Desktop: { 'Akademie.command': 'file' },
    automatizace: {
      app: { server: {}, web: {} }, akademie: {}, docs: { 'PLAN.md': 'file' },
      tests: { 'faze-01': { 'ukazka.spec.ts': 'file' }, 'faze-02': {} },
      'package.json': 'file', 'playwright.config.ts': 'file', 'README.md': 'file',
    },
  } },
};

function resolvePath(cwd: string, target: string) {
  if (!target || target === '~') return HOME;
  const parts = (target.startsWith('/') ? target : target.startsWith('~') ? HOME + target.slice(1) : `${cwd}/${target}`).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (!p || p === '.') continue;
    if (p === '..') out.pop(); else out.push(p);
  }
  return '/' + out.join('/');
}

function nodeAt(fs: Dir, path: string): Dir | string | undefined {
  let cur: Dir | string = fs;
  for (const p of path.split('/').filter(Boolean)) {
    if (typeof cur === 'string' || !(p in cur)) return undefined;
    cur = cur[p];
  }
  return cur;
}

type TermTask = { prompt: string; cwd?: string; command?: string };

export function Terminal({ id, tasks }: { id: string; tasks: TermTask[] }) {
  const ex = useExercise(`terminal-${id}`);
  const [cwd, setCwd] = useState(HOME);
  const [lines, setLines] = useState<{ text: string; kind: 'in' | 'out' | 'err' }[]>([
    { text: 'Tohle je cvičný terminál. Nic se tu nemůže rozbít. Zkus napsat help.', kind: 'out' },
  ]);
  const [input, setInput] = useState('');
  const [step, setStep] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  // Braces matter: newer Chromium returns a Promise from scrollIntoView, React would treat it as cleanup.
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }); }, [lines]);

  const short = (p: string) => (p.startsWith(HOME) ? '~' + p.slice(HOME.length) : p);

  const exec = (raw: string) => {
    const cmd = raw.trim();
    const [name, ...args] = cmd.split(/\s+/);
    const out: { text: string; kind: 'out' | 'err' }[] = [];
    let nextCwd = cwd;
    switch (name) {
      case '': break;
      case 'help': out.push({ text: 'Umím: pwd, ls, cd <složka>, cd .., clear, node -v, npm -v', kind: 'out' }); break;
      case 'pwd': out.push({ text: cwd, kind: 'out' }); break;
      case 'ls': {
        const target = resolvePath(cwd, args.find((a) => !a.startsWith('-')) ?? '.');
        const node = nodeAt(DEFAULT_FS, target);
        if (!node || typeof node === 'string') out.push({ text: `ls: ${args[0] ?? ''}: Taková složka neexistuje`, kind: 'err' });
        else out.push({ text: Object.keys(node).map((k) => (typeof node[k] === 'string' ? k : `${k}/`)).join('   ') || '(prázdná složka)', kind: 'out' });
        break;
      }
      case 'cd': {
        const target = resolvePath(cwd, args[0] ?? '~');
        const node = nodeAt(DEFAULT_FS, target);
        if (!node || typeof node === 'string') out.push({ text: `cd: ${args[0]}: Taková složka neexistuje`, kind: 'err' });
        else nextCwd = target;
        break;
      }
      case 'clear': setLines([]); setInput(''); return;
      case 'node': out.push({ text: 'v22.22.0', kind: 'out' }); break;
      case 'npm': out.push({ text: args[0] === '-v' ? '10.9.4' : 'Tady v cvičném terminálu umím jen npm -v.', kind: 'out' }); break;
      default: out.push({ text: `${name}: tenhle příkaz cvičný terminál nezná. Napiš help.`, kind: 'err' });
    }
    setCwd(nextCwd);
    setLines((l) => [...l, { text: `${short(cwd)} $ ${cmd}`, kind: 'in' }, ...out]);
    setInput('');
    const task = tasks[step];
    if (task && !ex.done) {
      const cwdOk = !task.cwd || resolvePath(HOME, task.cwd) === nextCwd;
      const cmdOk = !task.command || cmd.startsWith(task.command);
      if (cwdOk && cmdOk && !out.some((o) => o.kind === 'err')) {
        play('click');
        if (step + 1 === tasks.length) ex.complete(true);
        setStep((s) => s + 1);
      }
    }
  };

  return (
    <div className="exercise terminal-ex">
      <div className="ex-head"><span className="ex-kind">⌨️ Cvičný terminál</span>{ex.done && <span className="ex-done">✓ splněno</span>}</div>
      <ol className="term-tasks">
        {tasks.map((t, i) => <li key={i} className={i < step || ex.done ? 'done' : i === step ? 'current' : ''}>{t.prompt}</li>)}
      </ol>
      <div className="terminal" onClick={() => document.getElementById(`term-${id}`)?.focus()}>
        {lines.map((l, i) => <div key={i} className={`term-${l.kind}`}>{l.text}</div>)}
        <form onSubmit={(e) => { e.preventDefault(); exec(input); }} className="term-input">
          <span>{short(cwd)} $</span>
          <input id={`term-${id}`} aria-label="Příkaz" value={input} onChange={(e) => setInput(e.target.value)} autoComplete="off" spellCheck={false} />
        </form>
        <div ref={endRef} />
      </div>
    </div>
  );
}

// ---------- Animations ----------

const ANIMS: Record<string, { title: string; frames: { text: string; scene: string }[] }> = {
  'auto-waiting': {
    title: 'Auto-waiting: Playwright počká, až se prvek objeví',
    frames: [
      { text: 'Test chce kliknout na „Uložit“.', scene: 'robot-wait' },
      { text: 'Stránka se ještě načítá… Playwright trpělivě čeká a zkouší to znovu.', scene: 'loading' },
      { text: 'Tlačítko se objevilo. Playwright klikne hned v tu chvíli. Žádné zbytečné čekání navíc.', scene: 'click' },
      { text: 'Pevné čekání (waitForTimeout) by čekalo buď moc krátce (test spadne), nebo moc dlouho (test je pomalý).', scene: 'compare' },
    ],
  },
  'git-push': {
    title: 'Commit a push: ukládání pozice ve hře',
    frames: [
      { text: 'Upravíš soubory v počítači.', scene: 'edit' },
      { text: 'Commit = uložení pozice. Krabička se změnami dostane popisek.', scene: 'commit' },
      { text: 'Push = odeslání uložených pozic na GitHub. Teď jsou v bezpečí i ve tvém portfoliu.', scene: 'push' },
    ],
  },
  'test-run': {
    title: 'Jak běží automatický test',
    frames: [
      { text: 'Robot otevře prohlížeč…', scene: 'open' },
      { text: '…vyplní formulář přesně podle kroků test casu…', scene: 'fill' },
      { text: '…a ověří výsledek. Zelená = prošlo, červená = něco nesedí.', scene: 'verify' },
    ],
  },
  dilna: {
    title: 'Výbava dílny: co je k čemu',
    frames: [
      { text: 'VS Code je batoh: máš v něm všechno nářadí. Tady testy píšeš a spouštíš.', scene: 'vscode' },
      { text: 'Node.js je doprava a motor zároveň. Bez něj se testy nerozjedou, jako hra bez konzole.', scene: 'node' },
      { text: 'npm je obchod s doplňky. Odtud se do projektu nainstaloval třeba Playwright.', scene: 'npm' },
      { text: 'Playwright je robot, který podle tvého testu kliká v prohlížeči.', scene: 'playwright' },
    ],
  },
  pyramid: {
    title: 'Testovací pyramida',
    frames: [
      { text: 'Dole je hodně rychlých a levných testů jednotlivých kousků kódu (unit testy).', scene: 'unit' },
      { text: 'Uprostřed testy spolupráce částí, třeba API.', scene: 'api' },
      { text: 'Nahoře je méně pomalejších end-to-end testů přes prohlížeč. Ty budeš psát ty.', scene: 'e2e' },
    ],
  },
};

export function Animation({ name }: { name: keyof typeof ANIMS }) {
  const anim = ANIMS[name];
  const [frame, setFrame] = useState(0);
  // Starts paused on the first frame; the student presses play herself.
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => setFrame((f) => (f + 1 < anim.frames.length ? f + 1 : f)), 3200);
    if (frame + 1 >= anim.frames.length) setPlaying(false);
    return () => clearTimeout(t);
  }, [frame, playing, anim.frames.length]);
  const f = anim.frames[frame];
  return (
    <figure className="animation">
      <figcaption>🎞️ {anim.title}</figcaption>
      <div className={`anim-stage anim-${name} scene-${f.scene}`} aria-hidden="true">
        <AnimScene name={name} scene={f.scene} />
      </div>
      <p className="anim-text" aria-live="polite">{f.text}</p>
      <div className="anim-controls">
        <button type="button" className={`btn anim-btn anim-play ${started ? '' : 'pulse-hint'}`}
          onClick={() => { setStarted(true); if (!playing && frame + 1 >= anim.frames.length) setFrame(0); setPlaying((p) => !p); }}
          aria-label={playing ? 'Pozastavit' : 'Přehrát'}>{playing ? '⏸' : '▶'}</button>
        <button type="button" className="btn anim-btn" onClick={() => { setStarted(true); setFrame(0); setPlaying(true); }} aria-label="Přehrát znovu">↺</button>
        <span className="anim-dots">{anim.frames.map((_, i) => <span key={i} className={i === frame ? 'on' : ''} />)}</span>
      </div>
    </figure>
  );
}

function AnimScene({ name, scene }: { name: string; scene: string }) {
  if (name === 'dilna') {
    const items: [string, string, string][] = [['vscode', '🧑‍💻', 'VS Code'], ['node', '⚙️', 'Node.js'], ['npm', '🛒', 'npm'], ['playwright', '🤖', 'Playwright']];
    return (
      <svg viewBox="0 0 320 130">
        {items.map(([key, icon, label], i) => {
          const on = key === scene;
          return (
            <g key={key} transform={`translate(${20 + i * 75} 20)`} opacity={on ? 1 : 0.35} className="anim-fade">
              <rect width="60" height="60" rx="14" fill={on ? '#fff4d6' : '#f3eee6'} stroke={on ? '#ff7a59' : '#e2d8c9'} strokeWidth="3" />
              <text x="30" y="41" textAnchor="middle" fontSize="28">{icon}</text>
              <text x="30" y="82" textAnchor="middle" fontSize="11" fontWeight={on ? 700 : 400}>{label}</text>
            </g>
          );
        })}
      </svg>
    );
  }
  if (name === 'pyramid') {
    const lit = { unit: 0, api: 1, e2e: 2 }[scene] ?? 0;
    return (
      <svg viewBox="0 0 300 160">
        {[['E2E (prohlížeč)', 95, 20, 110], ['API / integrace', 62, 65, 176], ['Unit testy', 30, 110, 240]].map(([label, x, y, w], i) => (
          <g key={i} opacity={2 - i <= lit ? 1 : 0.25} className="anim-fade">
            <rect x={Number(x)} y={Number(y)} width={Number(w)} height="40" rx="6" fill={['#ff7a59', '#7b5cff', '#2bb3a3'][i]} />
            <text x="150" y={Number(y) + 25} textAnchor="middle" fill="#fff" fontWeight="700" fontSize="13">{label}</text>
          </g>
        ))}
      </svg>
    );
  }
  if (name === 'git-push') {
    const pos = { edit: 0, commit: 1, push: 2 }[scene] ?? 0;
    return (
      <svg viewBox="0 0 300 140">
        <rect x="10" y="40" width="90" height="70" rx="8" fill="#e9eef5" /><text x="55" y="128" textAnchor="middle" fontSize="12">Tvůj počítač</text>
        <rect x="200" y="40" width="90" height="70" rx="8" fill="#24292f" /><text x="245" y="128" textAnchor="middle" fontSize="12">GitHub</text>
        <text x="245" y="82" textAnchor="middle" fontSize="26">🐙</text>
        <g className="anim-move" style={{ transform: `translateX(${pos === 2 ? 190 : 0}px)` }}>
          <rect x="30" y={pos >= 1 ? 55 : 62} width="50" height="36" rx="4" fill={pos >= 1 ? '#c9a227' : '#fff'} stroke="#8a6d10" />
          <text x="55" y="78" textAnchor="middle" fontSize="11">{pos >= 1 ? '📦 commit' : '✏️ změny'}</text>
        </g>
      </svg>
    );
  }
  if (name === 'test-run') {
    const step = { open: 0, fill: 1, verify: 2 }[scene] ?? 0;
    return (
      <svg viewBox="0 0 300 150">
        <rect x="60" y="15" width="200" height="120" rx="8" fill="#fff" stroke="#ccd" />
        <rect x="60" y="15" width="200" height="16" rx="8" fill="#e9eef5" />
        <rect x="90" y="50" width="140" height="14" rx="3" fill={step >= 1 ? '#dff3ec' : '#f1f1f4'} />
        <rect x="90" y="72" width="140" height="14" rx="3" fill={step >= 1 ? '#dff3ec' : '#f1f1f4'} />
        <rect x="130" y="96" width="60" height="18" rx="4" fill="#0b2545" />
        {step === 2 && <text x="160" y="40" textAnchor="middle" fontSize="18">✅</text>}
        <text x="25" y="90" fontSize="34" className="anim-bob">🤖</text>
      </svg>
    );
  }
  // auto-waiting
  return (
    <svg viewBox="0 0 300 150">
      <rect x="80" y="15" width="200" height="120" rx="8" fill="#fff" stroke="#ccd" />
      {scene === 'loading' && <circle cx="180" cy="75" r="16" fill="none" stroke="#7b5cff" strokeWidth="5" strokeDasharray="60 40" className="anim-spin" />}
      {(scene === 'click' || scene === 'compare') && <rect x="140" y="62" width="80" height="26" rx="6" fill="#0b2545" />}
      {(scene === 'click' || scene === 'compare') && <text x="180" y="80" textAnchor="middle" fill="#fff" fontSize="12">Uložit</text>}
      {scene === 'click' && <text x="200" y="98" fontSize="22">👆</text>}
      {scene === 'compare' && <text x="180" y="120" textAnchor="middle" fontSize="11" fill="#a4161a">waitForTimeout(3000) ⏳ ✗</text>}
      <text x="20" y="90" fontSize="34" className={scene === 'loading' || scene === 'robot-wait' ? 'anim-bob' : ''}>🤖</text>
      {scene === 'robot-wait' && <text x="50" y="50" fontSize="14">„Uložit“?</text>}
    </svg>
  );
}
