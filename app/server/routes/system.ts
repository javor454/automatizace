// Health, UI config, dashboard, theme stylesheet, data reset and Akademie control API.
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname } from 'node:path';
import { get, resetDb } from '../db.ts';
import { config, signOrigin } from '../config.ts';
import { clearOverride, feature, flagSnapshot, isBug, setOverride } from '../flags.ts';
import { ApiError, requireUser } from '../auth.ts';
import { clearSignatures } from '../sign/store.ts';

export const runtime = { latency: config.latency };

export function controlToken(): string {
  if (!existsSync(config.controlTokenFile)) {
    mkdirSync(dirname(config.controlTokenFile), { recursive: true });
    writeFileSync(config.controlTokenFile, randomBytes(16).toString('hex'));
  }
  return readFileSync(config.controlTokenFile, 'utf8').trim();
}

const isLocal = (req: FastifyRequest) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.ip);

function requireControl(req: FastifyRequest) {
  if (req.headers['x-akademie-token'] !== controlToken()) throw new ApiError(403, 'FORBIDDEN', 'Přístup odepřen.');
}

// Visual regression (B21) is delivered as an extra stylesheet the page always loads.
const BROKEN_THEME = `
.dashboard-tiles { grid-template-columns: 1fr 2fr 1fr !important; align-items: end !important; }
.dashboard-tiles .tile:nth-child(2) { margin-top: 28px; }
.btn-new-client { background: #d8d8d8 !important; color: #5a5a5a !important; border-color: #c4c4c4 !important; }
`;

export default async function systemRoutes(app: FastifyInstance) {
  app.get('/api/health', async () => ({ status: 'ok' }));

  app.get('/api/config', async () => ({ signUrl: signOrigin(), features: { notes: feature('notes') } }));

  app.get('/theme.css', async (_req, reply) => {
    reply.header('Content-Type', 'text/css; charset=utf-8').header('Cache-Control', 'no-store');
    return isBug('B21') ? BROKEN_THEME : '/* Barkleys theme */\n';
  });

  app.get('/api/dashboard', async (req) => {
    const user = requireUser(req);
    if (user.role === 'admin') {
      const active = get(`SELECT COUNT(*) AS n FROM users WHERE status = 'active'`)!.n;
      const blocked = get(`SELECT COUNT(*) AS n FROM users WHERE status = 'blocked'`)!.n;
      return { tiles: [
        { key: 'active-users', label: 'Aktivní uživatelé', value: active, link: '/uzivatele' },
        { key: 'blocked-users', label: 'Zablokovaní uživatelé', value: blocked, link: '/uzivatele' },
      ] };
    }
    const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
    const clients = get('SELECT COUNT(*) AS n FROM clients WHERE branch = ?', user.branch)!.n;
    const drafts = get(`SELECT COUNT(*) AS n FROM orders WHERE created_by = ? AND status = 'draft'`, user.id)!.n;
    const completed = get(
      `SELECT COUNT(DISTINCT o.id) AS n FROM orders o JOIN order_history h ON h.order_id = o.id
       WHERE o.branch = ? AND o.status = 'completed' AND h.status = 'completed' AND h.at >= ?`, user.branch, monthStart,
    )!.n;
    const tiles = [
      { key: 'my-clients', label: 'Moji klienti', value: clients, link: '/klienti' },
      { key: 'drafts', label: 'Rozpracované objednávky', value: drafts, link: '/objednavky?stav=draft' },
      { key: 'completed-month', label: 'Dokončené tento měsíc', value: completed, link: '/objednavky?stav=completed' },
    ];
    if (user.role === 'manager') {
      const pending = get(`SELECT COUNT(*) AS n FROM orders WHERE branch = ? AND status = 'pending_approval'`, user.branch)!.n;
      tiles.push({ key: 'pending-approval', label: 'Ke schválení', value: pending, link: '/schvalovani' });
    }
    return { tiles };
  });

  app.post('/api/test/reset', async (req) => {
    if (!isLocal(req)) throw new ApiError(403, 'FORBIDDEN', 'Reset je povolený jen z localhostu.');
    resetDb();
    clearSignatures();
    return { ok: true };
  });

  app.get('/__control/bugs', async (req) => {
    requireControl(req);
    return flagSnapshot();
  });

  app.put('/__control/bugs', async (req) => {
    requireControl(req);
    const body = (req.body ?? {}) as { active?: string[]; sabotage?: string[]; features?: Record<string, boolean> };
    setOverride(body);
    return flagSnapshot();
  });

  app.delete('/__control/bugs', async (req) => {
    requireControl(req);
    clearOverride();
    return flagSnapshot();
  });

  app.put('/__control/settings', async (req) => {
    requireControl(req);
    const body = (req.body ?? {}) as { latency?: boolean };
    if (typeof body.latency === 'boolean') runtime.latency = body.latency;
    return { latency: runtime.latency };
  });
}
