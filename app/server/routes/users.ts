import type { FastifyInstance } from 'fastify';
import { all, get, run } from '../db.ts';
import { ApiError, notFound, requirePermission, toUser, validation } from '../auth.ts';
import { hashPassword } from '../domain/password.ts';
import { SEED_PASSWORD } from '../seed.ts';

const ROLES = ['advisor', 'manager', 'admin'];
const BRANCHES = ['praha', 'brno'];

function validateUser(body: any, opts: { creating: boolean }) {
  const fields: Record<string, string> = {};
  const v = {
    firstName: String(body.firstName ?? '').trim(),
    lastName: String(body.lastName ?? '').trim(),
    login: String(body.login ?? '').trim(),
    role: String(body.role ?? ''),
    branch: body.branch ? String(body.branch) : null,
  };
  if (opts.creating) {
    if (!v.firstName) fields.firstName = 'Toto pole je povinné.';
    if (!v.lastName) fields.lastName = 'Toto pole je povinné.';
    if (!v.login) fields.login = 'Toto pole je povinné.';
    else if (!/^[a-z0-9.]+$/.test(v.login)) fields.login = 'Login smí obsahovat jen malá písmena, číslice a tečku.';
    else if (get('SELECT id FROM users WHERE lower(login) = lower(?)', v.login)) fields.login = 'Tento login už existuje.';
  }
  if (!ROLES.includes(v.role)) fields.role = 'Vyberte roli.';
  if (v.role === 'admin') v.branch = null;
  else if (!v.branch || !BRANCHES.includes(v.branch)) fields.branch = 'Vyberte pobočku.';
  return { fields, v };
}

export default async function userRoutes(app: FastifyInstance) {
  app.get('/api/users', async (req) => {
    requirePermission(req, 'users.manage');
    const rows = all('SELECT * FROM users ORDER BY last_name, first_name');
    return { items: rows.map(toUser) };
  });

  app.get('/api/users/:id', async (req) => {
    requirePermission(req, 'users.manage');
    const row = get('SELECT * FROM users WHERE id = ?', Number((req.params as any).id));
    if (!row) throw notFound();
    return { user: toUser(row) };
  });

  app.post('/api/users', async (req, reply) => {
    requirePermission(req, 'users.manage');
    const { fields, v } = validateUser(req.body ?? {}, { creating: true });
    if (Object.keys(fields).length) throw validation(fields);
    const id = run(
      `INSERT INTO users (login, first_name, last_name, role, branch, status, password_hash) VALUES (?, ?, ?, ?, ?, 'active', ?)`,
      v.login, v.firstName, v.lastName, v.role, v.branch, hashPassword(SEED_PASSWORD),
    );
    reply.code(201);
    return { user: toUser(get('SELECT * FROM users WHERE id = ?', id)!), message: `Uživatel ${v.login} byl vytvořen.` };
  });

  app.put('/api/users/:id', async (req) => {
    requirePermission(req, 'users.manage');
    const row = get('SELECT * FROM users WHERE id = ?', Number((req.params as any).id));
    if (!row) throw notFound();
    const { fields, v } = validateUser(req.body ?? {}, { creating: false });
    if (Object.keys(fields).length) throw validation(fields);
    run('UPDATE users SET role = ?, branch = ? WHERE id = ?', v.role, v.branch, row.id);
    return { user: toUser(get('SELECT * FROM users WHERE id = ?', row.id)!), message: 'Změny byly uloženy.' };
  });

  for (const action of ['block', 'unblock'] as const) {
    app.post(`/api/users/:id/${action}`, async (req) => {
      const me = requirePermission(req, 'users.manage');
      const row = get('SELECT * FROM users WHERE id = ?', Number((req.params as any).id));
      if (!row) throw notFound();
      if (row.id === me.id) throw new ApiError(400, 'SELF_BLOCK', 'Nemůžete zablokovat sám sebe.');
      run('UPDATE users SET status = ? WHERE id = ?', action === 'block' ? 'blocked' : 'active', row.id);
      return { user: toUser(get('SELECT * FROM users WHERE id = ?', row.id)!) };
    });
  }
}
