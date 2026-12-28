// Barkleys Sign — simulated signature tablet on its own origin (spec-app kap. 10).
import Fastify from 'fastify';
import { appOrigin } from '../config.ts';
import { isBug, isSabotage } from '../flags.ts';
import { addSignature } from './store.ts';
import { signPage } from './page.ts';

export async function createSignServer() {
  const app = Fastify();

  app.get('/', async (req, reply) => {
    const orderId = Number((req.query as any)?.orderId) || null;
    // Behaviour knobs are neutral settings; the page itself has no notion of defects.
    const settings = {
      orderId,
      parentOrigin: appOrigin(),
      minInk: isBug('B17') ? 0 : 150,
      showRetry: !isBug('B18'),
      notifyParent: !isSabotage('P16'),
      offlineMessage: isSabotage('P17') ? 'Chyba.' : 'Tablet není dostupný.',
      idleTimeoutMs: 120_000,
    };
    reply.header('Content-Type', 'text/html; charset=utf-8').header('Cache-Control', 'no-store');
    return signPage(settings);
  });

  app.get('/api/tablet/status', async () => ({ online: true }));

  app.post('/api/signatures', async (req, reply) => {
    const orderId = Number((req.body as any)?.orderId);
    if (!orderId) {
      reply.code(400);
      return { error: { code: 'VALIDATION', message: 'Chybí objednávka.' } };
    }
    const sig = addSignature(orderId);
    reply.code(201);
    return { signatureId: sig.id };
  });

  return app;
}
