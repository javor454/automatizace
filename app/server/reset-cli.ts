// `npm run reset`: reset through the running server if there is one, otherwise directly in the DB.
import { config } from './config.ts';

try {
  const res = await fetch(`http://localhost:${config.appPort}/api/test/reset`, { method: 'POST' });
  if (!res.ok) throw new Error(String(res.status));
  console.log('Data Barkleys byla obnovena do výchozího stavu.');
} catch {
  const { openDb, resetDb } = await import('./db.ts');
  openDb();
  resetDb();
  console.log('Data Barkleys byla obnovena do výchozího stavu (server neběží).');
}
