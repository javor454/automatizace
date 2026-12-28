import type { TestResult } from '../lib/api';
import { TestResults } from './TestResults';
import { ZofreSays } from './Zofre';

export type Sniff = {
  total: number; passed: number; activeBugs: number;
  broken: TestResult[];
  caught: { bug: string; name: string; test: string; regression: boolean }[];
};

export function SniffResult({ result }: { result: Sniff }) {
  if (result.total === 0 && !result.broken.length) {
    return <ZofreSays mood="premysli">Zatím tu nemáš žádné testy, není co očichat. Napiš první test a zkusíme to znovu.</ZofreSays>;
  }
  return (
    <section className="sniff-result" aria-label="Výsledek čmuchání">
      <h2>🐾 Výsledek čmuchání</h2>
      <div className="sniff-stats">
        <span>🧪 Testů: <strong>{result.total}</strong></span>
        <span>✅ Zelených: <strong>{result.passed}</strong></span>
        <span>🛠️ Rozbitých: <strong>{result.broken.length}</strong></span>
        <span>🐛 Chycených bugů: <strong>{result.caught.length}</strong></span>
      </div>
      {result.caught.map((c) => (
        <ZofreSays key={c.bug} mood="slavi">
          Tvůj test <strong>„{c.test}“</strong> chytil bug <strong>{c.name}</strong>! 🫙 {c.regression && 'Navíc je to starší test, takže chytil regresi.'}
        </ZofreSays>
      ))}
      {!result.caught.length && !result.broken.length && (
        <ZofreSays mood="vita">Všechny testy jsou zelené. {result.activeBugs > 0 ? 'Někde se ale pořád schovávají bugy. Podívej se do Bugdexu, kde hledat. 🐛' : 'Žádný schovaný bug teď není aktivní.'}</ZofreSays>
      )}
      {result.broken.length > 0 && (
        <>
          <h3>Testy, které selhávají i bez bugů</h3>
          <p className="muted">Tyhle testy mají chybu samy v sobě. Podívej se na vysvětlení.</p>
          <TestResults tests={result.broken} where="Čmuchání v Akademii" />
        </>
      )}
    </section>
  );
}
