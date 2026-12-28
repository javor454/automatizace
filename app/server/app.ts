import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { config } from './config.ts';
import { ApiError } from './auth.ts';
import authRoutes from './routes/auth.ts';
import clientRoutes from './routes/clients.ts';
import orderRoutes from './routes/orders.ts';
import userRoutes from './routes/users.ts';
import noteRoutes from './routes/notes.ts';
import systemRoutes, { runtime } from './routes/system.ts';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function createApp() {
  const app = Fastify();
  await app.register(cookie);

  // Controlled latency (AC-TEST-07): hard-coded waits in tests become flaky, auto-waiting does not.
  app.addHook('onRequest', async (req) => {
    if (!runtime.latency) return;
    const url = req.url.split('?')[0];
    const slow = (req.method === 'GET' && url.startsWith('/api/clients')) || (req.method === 'POST' && url.startsWith('/api/orders'));
    if (slow) await sleep(300 + Math.floor(Math.random() * 900));
  });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof ApiError) {
      reply.code(err.status).send({ error: { code: err.code, message: err.message, fields: err.fields } });
      return;
    }
    const status = (err as any).statusCode ?? 500;
    if (status >= 500) console.error(err);
    reply.code(status).send({ error: { code: status >= 500 ? 'INTERNAL' : 'BAD_REQUEST', message: status >= 500 ? 'Interní chyba serveru.' : String((err as Error).message) } });
  });

  await app.register(systemRoutes);
  await app.register(authRoutes);
  await app.register(clientRoutes);
  await app.register(orderRoutes);
  await app.register(userRoutes);
  await app.register(noteRoutes);

  if (existsSync(resolve(config.webDist, 'index.html'))) {
    await app.register(fastifyStatic, { root: config.webDist, wildcard: false });
  }

  // SPA fallback: every non-API GET renders the React app.
  app.setNotFoundHandler((req, reply) => {
    if (req.method === 'GET' && !req.url.startsWith('/api') && !req.url.startsWith('/__control')) {
      if (existsSync(resolve(config.webDist, 'index.html'))) return reply.type('text/html').sendFile('index.html');
      return reply.type('text/plain').send('Frontend není sestavený. Spusť: npm run build -w app');
    }
    reply.code(404).send({ error: { code: 'NOT_FOUND', message: 'Záznam nenalezen.' } });
  });

  return app;
}
