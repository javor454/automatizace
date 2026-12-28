import { config } from './config.ts';
import { openDb } from './db.ts';
import { initFlags } from './flags.ts';
import { controlToken } from './routes/system.ts';
import { createApp } from './app.ts';
import { createSignServer } from './sign/server.ts';

openDb();
initFlags();
controlToken();

const app = await createApp();
const sign = await createSignServer();
await app.listen({ port: config.appPort, host: 'localhost' });
await sign.listen({ port: config.signPort, host: 'localhost' });
console.log(`Barkleys běží na http://localhost:${config.appPort} (podpis na :${config.signPort})`);

const shutdown = async () => {
  await Promise.allSettled([app.close(), sign.close()]);
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
