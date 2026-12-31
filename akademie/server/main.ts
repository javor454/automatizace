import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { env } from './config.ts';
import { getState, loadState, save } from './progress.ts';
import { originRepo } from './system.ts';
import { course } from './config.ts';
import { shutdown, startMain } from './processes.ts';
import { startTrainingWatchers } from './training.ts';
import { closeLab } from './locatorLab.ts';
import api from './api.ts';

loadState();
startTrainingWatchers();

// Jirka prepares the fork; learn the student's GitHub user from the origin remote.
originRepo().then((origin) => {
  const s = getState();
  if (origin && origin.owner.toLowerCase() !== course.upstream.owner.toLowerCase() && s.student.githubUser !== origin.owner) {
    s.student.githubUser = origin.owner;
    save();
  }
}).catch(() => {});

const app = Fastify({ bodyLimit: 2 * 1024 * 1024 });
await app.register(api);
if (existsSync(resolve(env.webDist, 'index.html'))) {
  await app.register(fastifyStatic, { root: env.webDist });
}
app.setNotFoundHandler((req, reply) => {
  if (req.method === 'GET' && !req.url.startsWith('/api')) return reply.type('text/html').sendFile('index.html');
  reply.code(404).send({ error: 'Nenalezeno.' });
});

await app.listen({ port: env.port, host: 'localhost' });
console.log(`\n🐾 Akademie běží na http://localhost:${env.port}\n   Toto okno nezavírej.\n`);

startMain().catch((e) => console.error('Barkleys se nepodařilo spustit:', e.message));
if (env.openBrowser && process.platform === 'darwin') execFile('open', [`http://localhost:${env.port}`]);

const stop = async () => {
  await closeLab();
  await shutdown();
  await app.close();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
