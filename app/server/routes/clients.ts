import type { FastifyInstance, FastifyRequest } from 'fastify';
import { all, get, run, nowIso, type Row } from '../db.ts';
import { isBug, isSabotage } from '../flags.ts';
import { ApiError, forbidden, notFound, requirePermission, validation, type User } from '../auth.ts';
import { MSG, normalizePhone, validateClient, type ClientInput } from '../domain/validation.ts';
import { ageOn, formatRc, normalizeRc, parseRc } from '../domain/rc.ts';
import { orderSummary } from './orders.ts';

const collator = new Intl.Collator('cs');
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function birthInfo(rc: string) {
  const parsed = parseRc(rc, { checksum: false });
  if (!parsed.ok) return { birthDate: null, age: null };
  let birthDate = parsed.birthDate;
  if (isBug('B03') && parsed.female) {
    // Display-only defect: female month offset (+50) is not subtracted.
    birthDate = new Date(birthDate.getFullYear(), birthDate.getMonth() + 50, birthDate.getDate());
  }
  const ymd = `${birthDate.getFullYear()}-${String(birthDate.getMonth() + 1).padStart(2, '0')}-${String(birthDate.getDate()).padStart(2, '0')}`;
  return { birthDate: ymd, age: ageOn(birthDate, new Date()) };
}

export function toClient(row: Row) {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    rc: formatRc(row.rc),
    email: row.email,
    phone: row.phone,
    street: row.street,
    city: row.city,
    psc: row.psc,
    branch: row.branch,
    status: row.status,
    createdAt: row.created_at,
    ...birthInfo(row.rc),
  };
}

export function loadClient(req: FastifyRequest, user: User, id: number, opts: { crossBranchBug?: boolean } = {}): Row {
  const row = get('SELECT * FROM clients WHERE id = ?', id);
  if (!row) throw notFound();
  const sameBranch = user.branch === row.branch;
  const adminSabotage = user.role === 'admin' && isSabotage('P15');
  if (!sameBranch && !adminSabotage && !(opts.crossBranchBug && isBug('B16'))) throw forbidden();
  return row;
}

function branchFilter(user: User) {
  // Admin sees nothing unless sabotage P15 lets them in; then they see everything.
  return user.role === 'admin' ? { sql: '1 = 1', params: [] as any[] } : { sql: 'branch = ?', params: [user.branch] };
}

export default async function clientRoutes(app: FastifyInstance) {
  app.get('/api/clients', async (req) => {
    const user = requirePermission(req, 'clients.read');
    const q = (req.query ?? {}) as { q?: string; page?: string; pageSize?: string };
    const page = Math.max(1, Number(q.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(q.pageSize) || 10));
    const f = branchFilter(user);
    let rows = all(`SELECT * FROM clients WHERE ${f.sql}`, ...f.params);

    const term = String(q.q ?? '').trim();
    if (term && !isSabotage('P03')) {
      const folded = fold(term);
      const rcTerm = isBug('B04') ? term.replace(/\s/g, '') : normalizeRc(term);
      rows = rows.filter((r) =>
        fold(r.first_name).includes(folded) ||
        fold(r.last_name).includes(folded) ||
        fold(`${r.first_name} ${r.last_name}`).includes(folded) ||
        fold(`${r.last_name} ${r.first_name}`).includes(folded) ||
        (rcTerm.length > 0 && r.rc.includes(rcTerm)),
      );
    }
    rows.sort((a, b) => collator.compare(a.last_name, b.last_name) || collator.compare(a.first_name, b.first_name));

    if (isSabotage('P10')) rows = [];
    const total = rows.length;
    let offset = (page - 1) * pageSize;
    if (isBug('B05') && page > 1) offset += 1;
    const items = rows.slice(offset, offset + pageSize).map(toClient);
    return { items, total, page, pageSize };
  });

  app.post('/api/clients', async (req, reply) => {
    const user = requirePermission(req, 'clients.write');
    if (isSabotage('P02')) throw new ApiError(500, 'INTERNAL', 'Interní chyba serveru.');
    const { fields, value } = validateClient((req.body ?? {}) as ClientInput);
    if (!fields.rc) {
      const normalized = normalizeRc(value.rc);
      const skipDuplicateCheck = isBug('B09') && !value.rc.includes('/');
      if (!skipDuplicateCheck && get('SELECT id FROM clients WHERE rc = ?', normalized)) fields.rc = MSG.rcDuplicate;
    }
    if (Object.keys(fields).length) {
      const duplicateOnly = Object.keys(fields).length === 1 && fields.rc === MSG.rcDuplicate;
      if (duplicateOnly) throw new ApiError(409, 'DUPLICATE', MSG.rcDuplicate, fields);
      throw validation(fields);
    }
    const id = run(
      `INSERT INTO clients (first_name, last_name, rc, email, phone, street, city, psc, branch, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      value.firstName, value.lastName, normalizeRc(value.rc), value.email, normalizePhone(value.phone),
      value.street, value.city, value.psc.replace(/\s/g, ''), user.branch ?? 'praha', user.id, nowIso(),
    );
    const client = toClient(get('SELECT * FROM clients WHERE id = ?', id)!);
    const shownLast = isBug('B02') ? client.lastName : client.firstName;
    reply.code(201);
    const message = isSabotage('P09') ? 'Uloženo.' : `Klient ${shownLast} ${client.lastName} byl založen.`;
    return { client, message };
  });

  app.get('/api/clients/:id', async (req) => {
    const user = requirePermission(req, 'clients.read');
    const row = loadClient(req, user, Number((req.params as any).id), { crossBranchBug: true });
    const client = toClient(row);
    return { client: isSabotage('P19') ? { ...client, email: '' } : client };
  });

  app.put('/api/clients/:id', async (req) => {
    const user = requirePermission(req, 'clients.write');
    const row = loadClient(req, user, Number((req.params as any).id));
    const { fields, value } = validateClient((req.body ?? {}) as ClientInput, { skipRc: true });
    if (Object.keys(fields).length) throw validation(fields);
    run(
      `UPDATE clients SET first_name = ?, last_name = ?, email = ?, phone = ?, street = ?, city = ?, psc = ? WHERE id = ?`,
      value.firstName, value.lastName, value.email, normalizePhone(value.phone), value.street, value.city,
      value.psc.replace(/\s/g, ''), row.id,
    );
    // B10: respond with the pre-update record, so the UI keeps showing stale data until reload.
    const fresh = isBug('B10') ? row : get('SELECT * FROM clients WHERE id = ?', row.id)!;
    return { client: toClient(fresh), message: 'Změny byly uloženy.' };
  });

  for (const action of ['activate', 'deactivate'] as const) {
    app.post(`/api/clients/:id/${action}`, async (req) => {
      const user = requirePermission(req, 'clients.write');
      const row = loadClient(req, user, Number((req.params as any).id));
      run('UPDATE clients SET status = ? WHERE id = ?', action === 'activate' ? 'active' : 'inactive', row.id);
      return { client: toClient(get('SELECT * FROM clients WHERE id = ?', row.id)!) };
    });
  }

  app.get('/api/clients/:id/eligibility', async (req) => {
    const user = requirePermission(req, 'orders.write');
    const row = loadClient(req, user, Number((req.params as any).id));
    if (isSabotage('P04')) throw new ApiError(500, 'INTERNAL', 'Interní chyba serveru.');
    if (row.status !== 'active') return { eligible: false, reason: 'Neaktivní klient nemůže dostat novou objednávku.' };
    return { eligible: true };
  });

  app.get('/api/clients/:id/orders', async (req) => {
    const user = requirePermission(req, 'clients.read');
    const row = loadClient(req, user, Number((req.params as any).id), { crossBranchBug: true });
    const orders = all('SELECT * FROM orders WHERE client_id = ? ORDER BY created_at DESC', row.id);
    return { items: orders.map(orderSummary) };
  });

  app.get('/api/clients/:id/documents', async (req) => {
    const user = requirePermission(req, 'clients.read');
    const row = loadClient(req, user, Number((req.params as any).id), { crossBranchBug: true });
    const docs = all('SELECT * FROM documents WHERE client_id = ? ORDER BY created_at DESC', row.id);
    return { items: docs.map((d) => ({ id: d.id, filename: d.filename, orderId: d.order_id, createdAt: d.created_at })) };
  });
}
