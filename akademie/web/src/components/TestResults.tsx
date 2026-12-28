// Friendly test results (AK-RUN-05/06) and the "Zeptej se Žofrého" prompt (AK-ZOF-03).
import { useState } from 'react';
import { api, type TestResult } from '../lib/api';
import { useStore } from '../lib/store';

export function buildPrompt(ctx: { where: string; file?: string; problem?: string; question?: string }) {
  return [
    'Ahoj Žofré, potřebuju poradit s Akademií.',
    `Kde jsem: ${ctx.where}.`,
    ctx.file ? `Soubor: ${ctx.file}` : '',
    ctx.problem ? `Co se děje:\n${ctx.problem}` : '',
    ctx.question ?? 'Vysvětli mi prosím jednoduše, co to znamená, a napověz mi další krok. Řešení mi zatím neříkej.',
  ].filter(Boolean).join('\n');
}

export function AskZofre({ where, file, problem, label = '🐶 Zeptej se Žofrého' }: { where: string; file?: string; problem?: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(buildPrompt({ where, file, problem }));
    setCopied(true);
  };
  return (
    <span className="ask-zofre">
      <button type="button" className="btn btn-ask" onClick={copy}>{label}</button>
      {copied && <span className="ask-help" role="status">📋 Zkopírováno! Otevři ve VS Code panel <strong>Claude Code</strong> a vlož zprávu (⌘V).</span>}
    </span>
  );
}

export function TestResults({ tests, where }: { tests: TestResult[]; where: string }) {
  const { state, toast } = useStore();
  if (!tests.length) return null;
  const root = state?.paths.tests ?? '';
  return (
    <ul className="test-results">
      {tests.map((t) => (
        <li key={t.id + t.title} className={`test-result ${t.status === 'passed' ? 'ok' : 'fail'}`}>
          <div className="tr-head">
            <span>{t.status === 'passed' ? '✅' : '❌'}</span>
            <strong>{t.title}</strong>
            <span className="muted">{t.file}:{t.line}</span>
          </div>
          {t.status !== 'passed' && t.translation && (
            <div className="tr-explain">
              <p><strong>Co se stalo:</strong> {t.translation.what}</p>
              <p><strong>Kde hledat:</strong> {t.translation.where}</p>
              <details><summary>Originální hláška Playwrightu</summary><pre>{t.translation.original}</pre></details>
              <div className="tr-actions">
                {t.trace && <button type="button" className="btn btn-small" onClick={async () => { await api('/api/open-trace', { path: t.trace }); toast('Trace se otevírá v novém okně.'); }}>🎞️ Otevřít trace</button>}
                <a className="btn btn-small" href={`vscode://file${root}/${t.error?.file ?? t.file}:${t.error?.line ?? t.line}`}>🧑‍💻 Otevřít test ve VS Code</a>
                <AskZofre where={where} file={`tests/${t.file}`} problem={`Test „${t.title}“ selhal.\n${t.translation.what}\n\nHláška:\n${t.translation.original.slice(0, 800)}`} />
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
