// Barkleys Sign — simulated signature tablet on its own origin (spec-app kap. 10).
import Fastify from 'fastify';
import { appOrigin } from '../config.ts';
import { isBug, isSabotage } from '../flags.ts';
import { addSignature, type Strokes } from './store.ts';
import { signPage } from './page.ts';

// Keeps only numeric points, capped at 5 000 points (AC-SIGN-07).
function sanitizeStrokes(raw: unknown): Strokes {
  if (!Array.isArray(raw)) return [];
  const out: Strokes = [];
  let budget = 5000;
  for (const stroke of raw) {
    if (!Array.isArray(stroke)) continue;
    const pts = stroke
      .filter((p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n)))
      .slice(0, budget)
      .map(([x, y]) => [Math.round(x), Math.round(y)] as [number, number]);
    budget -= pts.length;
    if (pts.length) out.push(pts);
    if (budget <= 0) break;
  }
  return out;
}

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
    const sig = addSignature(orderId, sanitizeStrokes((req.body as any)?.strokes));
    reply.code(201);
    return { signatureId: sig.id };
  });

  return app;
}
