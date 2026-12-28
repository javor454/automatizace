// Interactive exercises used in lesson MDX: Quiz, Blocks, Sort, CodeExplorer, ErrorDecoder, Compare.
import { useMemo, useState, type ReactNode } from 'react';
import { useExercise } from '../lib/lesson';
import { play } from '../lib/sound';

function DoneBadge({ done }: { done: boolean }) {
  return done ? <span className="ex-done" aria-label="splněno">✓ splněno</span> : null;
}

// deterministic shuffle so the exercise looks the same on every visit
function shuffle<T>(items: T[], seed: string): T[] {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    h = (h * 1103515245 + 12345) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  if (out.every((x, i) => x === items[i]) && out.length > 1) [out[0], out[1]] = [out[1], out[0]];
  return out;
}

type QuizOption = { text: string; correct?: boolean; why: string };

export function Quiz({ id, question, options }: { id: string; question: string; options: QuizOption[] }) {
  const ex = useExercise(`quiz-${id}`);
  const [picked, setPicked] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState(0);
  const correctCount = options.filter((o) => o.correct).length;
  const pickedCorrect = picked.filter((i) => options[i].correct).length;
  const solved = ex.done || pickedCorrect === correctCount;

  const pick = (i: number) => {
    if (picked.includes(i) || solved) return;
    const next = [...picked, i];
    setPicked(next);
    if (!options[i].correct) { setMistakes((m) => m + 1); play('oops'); return; }
    if (next.filter((x) => options[x].correct).length === correctCount) ex.complete(mistakes === 0);
    else play('click');
  };

  return (
    <div className="exercise quiz">
      <div className="ex-head"><span className="ex-kind">🧩 Kvíz</span><DoneBadge done={solved} /></div>
      <p className="quiz-q">{question}</p>
      {correctCount > 1 && <p className="muted">Správných odpovědí je {correctCount}.</p>}
      <ul className="quiz-options">
        {options.map((o, i) => {
          const shown = picked.includes(i) || (ex.done && o.correct);
          return (
            <li key={i}>
              <button type="button" className={`quiz-option ${shown ? (o.correct ? 'right' : 'wrong') : ''}`} onClick={() => pick(i)} aria-pressed={picked.includes(i)}>
                {o.text}
              </button>
              {shown && <p className={`quiz-why ${o.correct ? 'right' : 'wrong'}`}>{o.correct ? '✅ ' : '❌ '}{o.why}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Blocks({ id, lines, task }: { id: string; lines: string[]; task?: string }) {
  const ex = useExercise(`blocks-${id}`);
  const [order, setOrder] = useState(() => shuffle(lines.map((_, i) => i), id));
  const [checked, setChecked] = useState(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const solved = ex.done;

  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    const next = [...order];
    const [x] = next.splice(from, 1);
    next.splice(to, 0, x);
    setOrder(next);
    setChecked(false);
  };
  const check = () => {
    setChecked(true);
    if (order.every((v, i) => v === i)) ex.complete(true);
    else play('oops');
  };
  const display = solved ? lines.map((_, i) => i) : order;

  return (
    <div className="exercise blocks">
      <div className="ex-head"><span className="ex-kind">🧱 Poskládej test</span><DoneBadge done={solved} /></div>
      <p>{task ?? 'Přetáhni řádky (nebo použij šipky) do správného pořadí.'}</p>
      <ol className="block-list">
        {display.map((lineIdx, pos) => (
          <li
            key={lineIdx}
            draggable={!solved}
            onDragStart={() => setDragging(pos)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (dragging !== null) move(dragging, pos); setDragging(null); }}
            className={`block ${checked || solved ? (lineIdx === pos ? 'right' : 'wrong') : ''}`}
          >
            <code>{lines[lineIdx]}</code>
            {!solved && (
              <span className="block-moves">
                <button type="button" aria-label="Posunout nahoru" onClick={() => move(pos, pos - 1)}>▲</button>
                <button type="button" aria-label="Posunout dolů" onClick={() => move(pos, pos + 1)}>▼</button>
              </span>
            )}
          </li>
        ))}
      </ol>
      {!solved && <button type="button" className="btn btn-primary" onClick={check}>Zkontrolovat</button>}
      {checked && !solved && <p className="hint">Zelené řádky už jsou na svém místě. Zkus přesunout ty červené.</p>}
    </div>
  );
}

export function Sort({ id, categories, items }: { id: string; categories: string[]; items: { text: string; category: string }[] }) {
  const ex = useExercise(`sort-${id}`);
  const shuffled = useMemo(() => shuffle(items, id), [items, id]);
  const [placed, setPlaced] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const place = (text: string, category: string) => {
    const item = items.find((x) => x.text === text)!;
    if (item.category !== category) { setMistakes((m) => m + 1); play('oops'); setSelected(null); return; }
    const next = { ...placed, [text]: category };
    setPlaced(next);
    setSelected(null);
    play('click');
    if (Object.keys(next).length === items.length) ex.complete(mistakes === 0);
  };
  const remaining = ex.done ? [] : shuffled.filter((x) => !placed[x.text]);

  return (
    <div className="exercise sort">
      <div className="ex-head"><span className="ex-kind">🗂️ Roztřiď</span><DoneBadge done={ex.done} /></div>
      <p>Klikni na kartičku a pak na správnou skupinu (nebo ji přetáhni).</p>
      <div className="sort-pool">
        {remaining.map((x) => (
          <button key={x.text} type="button" draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', x.text)}
            className={`sort-card ${selected === x.text ? 'selected' : ''}`} onClick={() => setSelected(x.text)}>
            {x.text}
          </button>
        ))}
        {remaining.length === 0 && <p className="muted">Hotovo, všechno je roztříděné. 🎉</p>}
      </div>
      <div className="sort-bins">
        {categories.map((c) => (
          <div key={c} className="sort-bin" role="button" tabIndex={0} aria-label={`Skupina ${c}`}
            onClick={() => selected && place(selected, c)}
            onKeyDown={(e) => { if (e.key === 'Enter' && selected) place(selected, c); }}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => place(e.dataTransfer.getData('text/plain'), c)}>
            <h4>{c}</h4>
            {items.filter((x) => (ex.done ? x.category === c : placed[x.text] === c)).map((x) => <div key={x.text} className="sort-card placed">{x.text}</div>)}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CodeExplorer({ id, code, notes = {}, task }: { id?: string; code: string; notes?: Record<number, string>; task?: { prompt: string; answer: number | number[]; hint?: string } }) {
  const ex = useExercise(task ? `code-${id}` : undefined);
  const lines = code.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n');
  const [active, setActive] = useState<number | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const answers = task ? ([] as number[]).concat(task.answer) : [];

  const click = (n: number) => {
    setActive(n);
    if (!task || ex.done) return;
    if (answers.includes(n)) { setWrong(null); ex.complete(true); } else { setWrong(n); play('oops'); }
  };

  return (
    <div className={`exercise code-explorer ${task ? '' : 'code-explorer-plain'}`}>
      <div className="ex-head"><span className="ex-kind">🔎 {task ? 'Najdi v kódu' : 'Prozkoumej kód'}</span><DoneBadge done={ex.done} /></div>
      {task && <p><strong>{task.prompt}</strong></p>}
      {!task && <p className="muted">Klikni na řádek a uvidíš vysvětlení.</p>}
      <pre className="code">
        {lines.map((l, i) => {
          const n = i + 1;
          const cls = [active === n ? 'active' : '', wrong === n ? 'wrong' : '', ex.done && answers.includes(n) ? 'right' : '', notes[n] ? 'has-note' : ''].join(' ');
          return (
            <div key={n} className={`code-line ${cls}`} onClick={() => click(n)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') click(n); }}>
              <span className="ln">{n}</span><span>{l || ' '}</span>
            </div>
          );
        })}
      </pre>
      {active && notes[active] && <div className="code-note">💬 {notes[active]}</div>}
      {wrong && task?.hint && <p className="hint">{task.hint}</p>}
    </div>
  );
}

export function ErrorDecoder({ id, error, tasks }: { id: string; error: string; tasks: { prompt: string; line: number; explain: string }[] }) {
  const ex = useExercise(`error-${id}`);
  const lines = error.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n');
  const [step, setStep] = useState(0);
  const [found, setFound] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const current = ex.done ? null : tasks[step];

  const click = (n: number) => {
    if (!current) return;
    if (n === current.line) {
      setFound((f) => [...f, n]);
      setWrong(null);
      play('click');
      if (step + 1 === tasks.length) ex.complete(true);
      setStep((s) => s + 1);
    } else { setWrong(n); play('oops'); }
  };

  return (
    <div className="exercise error-decoder">
      <div className="ex-head"><span className="ex-kind">🕵️ Rozlušti chybu</span><DoneBadge done={ex.done} /></div>
      {current && <p><strong>Úkol {step + 1}/{tasks.length}:</strong> {current.prompt}</p>}
      <pre className="code error-text">
        {lines.map((l, i) => (
          <div key={i} className={`code-line ${found.includes(i + 1) || (ex.done && tasks.some((t) => t.line === i + 1)) ? 'right' : ''} ${wrong === i + 1 ? 'wrong' : ''}`}
            onClick={() => click(i + 1)} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') click(i + 1); }}>
            <span>{l || ' '}</span>
          </div>
        ))}
      </pre>
      {tasks.slice(0, ex.done ? tasks.length : step).map((t, i) => <p key={i} className="code-note">✅ {t.explain}</p>)}
    </div>
  );
}

export function Compare({ steps, code, title = 'Test case vs. kód' }: { steps: { text: string; lines: number[] }[]; code: string; title?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const lines = code.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n');
  const lineToStep = (n: number) => steps.findIndex((s) => s.lines.includes(n));
  return (
    <div className="exercise compare">
      <div className="ex-head"><span className="ex-kind">🔁 {title}</span></div>
      <p className="muted">Najeď myší na krok vlevo nebo na řádek vpravo.</p>
      <div className="compare-grid">
        <table className="testcase">
          <thead><tr><th>#</th><th>Krok test casu</th></tr></thead>
          <tbody>
            {steps.map((s, i) => (
              <tr key={i} className={hover === i ? 'hl' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <td>{i + 1}</td><td>{s.text}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <pre className="code">
          {lines.map((l, i) => {
            const st = lineToStep(i + 1);
            return (
              <div key={i} className={`code-line ${st >= 0 && st === hover ? 'hl' : ''}`} onMouseEnter={() => st >= 0 && setHover(st)} onMouseLeave={() => setHover(null)}>
                <span className="ln">{i + 1}</span><span>{l || ' '}</span>
              </div>
            );
          })}
        </pre>
      </div>
    </div>
  );
}

export function Tip({ children, title = 'Tip' }: { children: ReactNode; title?: string }) {
  return <aside className="callout callout-tip"><strong>💡 {title}</strong><div>{children}</div></aside>;
}

export function Warning({ children, title = 'Pozor' }: { children: ReactNode; title?: string }) {
  return <aside className="callout callout-warning"><strong>⚠️ {title}</strong><div>{children}</div></aside>;
}

export function Summary({ children }: { children: ReactNode }) {
  return <section className="callout callout-summary"><strong>🎒 Co už umíš</strong><div>{children}</div></section>;
}
