// Client notes — feature unlocked in phase 10 (spec-app 13.3).
import type { FastifyInstance } from 'fastify';
import { all, get, run, nowIso } from '../db.ts';
import { feature, isBug, isSabotage } from '../flags.ts';
import { forbidden, notFound, requirePermission, validation } from '../auth.ts';
import { loadClient } from './clients.ts';

function ensureEnabled() {
  if (!feature('notes')) throw notFound();
}

export default async function noteRoutes(app: FastifyInstance) {
  app.get('/api/clients/:id/notes', async (req) => {
    ensureEnabled();
    const user = requirePermission(req, 'clients.read');
    const client = loadClient(req, user, Number((req.params as any).id));
    const order = isBug('B22') ? 'ASC' : 'DESC';
    const rows = all(
      `SELECT n.*, u.first_name, u.last_name FROM notes n JOIN users u ON u.id = n.author_id
       WHERE n.client_id = ? ORDER BY n.created_at ${order}, n.id ${order}`, client.id,
    );
    return {
      items: rows.map((r) => ({
        id: r.id, text: r.text, createdAt: r.created_at, authorId: r.author_id,
        authorName: `${r.first_name} ${r.last_name}`, canDelete: r.author_id === user.id || isSabotage('P22'),
      })),
    };
  });

  app.post('/api/clients/:id/notes', async (req, reply) => {
    ensureEnabled();
    const user = requirePermission(req, 'clients.write');
    const client = loadClient(req, user, Number((req.params as any).id));
    const text = String((req.body as any)?.text ?? '').trim();
    if (!text) throw validation({ text: 'Toto pole je povinné.' });
    if (text.length > 500) throw validation({ text: 'Poznámka může mít nejvýš 500 znaků.' });
    const id = isSabotage('P21') ? 0 : run(
      'INSERT INTO notes (client_id, author_id, text, created_at) VALUES (?, ?, ?, ?)', client.id, user.id, text, nowIso(),
    );
    reply.code(201);
    return { note: { id, text }, message: 'Poznámka byla přidána.' };
  });

  app.delete('/api/notes/:id', async (req) => {
    ensureEnabled();
    const user = requirePermission(req, 'clients.write');
    const note = get('SELECT * FROM notes WHERE id = ?', Number((req.params as any).id));
    if (!note) throw notFound();
    loadClient(req, user, note.client_id);
    if (note.author_id !== user.id && !isSabotage('P22')) throw forbidden();
    run('DELETE FROM notes WHERE id = ?', note.id);
    return { ok: true, message: 'Poznámka byla smazána.' };
  });
}

