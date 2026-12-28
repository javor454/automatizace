import type { FastifyInstance, FastifyRequest } from 'fastify';
import { all, get, run, nowIso, nextCounter, type Row } from '../db.ts';
import { isBug, isSabotage } from '../flags.ts';
import { ApiError, forbidden, notFound, requirePermission, toUser, validation, type User } from '../auth.ts';
import { CATALOG, PRODUCTS, quoteLines, requiresApproval, savingsInterest, validateParams } from '../domain/products.ts';
import { contractPdf } from '../domain/pdf.ts';
import { findSignature } from '../sign/store.ts';
import { formatRc } from '../domain/rc.ts';
import { PRODUCT_LABELS, formatPsc } from '../../shared/format.ts';

const userName = (id: number) => {
  const u = get('SELECT first_name, last_name FROM users WHERE id = ?', id);
  return u ? `${u.first_name} ${u.last_name}` : '—';
};

const clientName = (id: number) => {
  const c = get('SELECT first_name, last_name FROM clients WHERE id = ?', id);
  return c ? `${c.first_name} ${c.last_name}` : '—';
};

export function orderSummary(row: Row) {
  return {
    id: row.id,
    number: row.number,
    clientId: row.client_id,
    clientName: clientName(row.client_id),
    product: row.product,
    productName: PRODUCT_LABELS[row.product],
    status: row.status,
    createdById: row.created_by,
    createdByName: userName(row.created_by),
    createdAt: row.created_at,
  };
}

function orderDetail(row: Row) {
  const params = JSON.parse(row.params);
  const creator = get('SELECT * FROM users WHERE id = ?', row.created_by)!;
  // B20 leaks the password hash of the creator.
  const createdBy = isBug('B20') ? { ...toUser(creator), passwordHash: creator.password_hash } : toUser(creator);
  const history = all('SELECT * FROM order_history WHERE order_id = ? ORDER BY id', row.id).map((h) => ({
    status: h.status, userName: userName(h.user_id), at: h.at, note: h.note,
  }));
  const doc = get('SELECT id FROM documents WHERE order_id = ?', row.id);
  return {
    ...orderSummary(row),
    params,
    lines: quoteLines(row.product, params),
    requiresApproval: requiresApproval(row.product, params),
    createdBy,
    history,
    rejectReason: row.reject_reason,
    documentId: doc?.id ?? null,
    updatedAt: row.updated_at,
  };
}

function loadOrder(user: User, id: number): Row {
  const row = get('SELECT * FROM orders WHERE id = ?', id);
  if (!row) throw notFound();
  const adminSabotage = user.role === 'admin' && isSabotage('P15');
  if (row.branch !== user.branch && !adminSabotage) throw forbidden();
  return row;
}

function setStatus(row: Row, status: string, user: User, note?: string) {
  const at = nowIso();
  run('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?', status, at, row.id);
  run('INSERT INTO order_history (order_id, status, user_id, at, note) VALUES (?, ?, ?, ?, ?)', row.id, status, user.id, at, note ?? null);
  if (status === 'completed') {
    run('INSERT INTO documents (client_id, order_id, filename, created_at) VALUES (?, ?, ?, ?)',
      row.client_id, row.id, `smlouva-${row.number}.pdf`, at);
  }
}

function checkClient(user: User, clientId: number): Row {
  const client = get('SELECT * FROM clients WHERE id = ?', clientId);
  if (!client) throw validation({ clientId: 'Vyberte klienta.' });
  if (client.branch !== user.branch) throw forbidden();
  if (client.status !== 'active') throw validation({ clientId: 'Neaktivní klient nemůže dostat novou objednávku.' });
  return client;
}

function parseBody(req: FastifyRequest) {
  const body = (req.body ?? {}) as { clientId?: number; product?: string; params?: Record<string, any>; draft?: boolean };
  const product = String(body.product ?? '');
  if (!PRODUCTS.includes(product as any)) throw validation({ product: 'Vyberte produkt.' });
  const { fields, params } = validateParams(product, body.params ?? {});
  return { body, product, params, fields };
}

const id = (req: FastifyRequest) => Number((req.params as any).id);

export default async function orderRoutes(app: FastifyInstance) {
  app.get('/api/products', async (req) => {
    requirePermission(req, 'orders.read');
    return { items: CATALOG };
  });

  app.post('/api/products/savings/interest', async (req) => {
    requirePermission(req, 'orders.read');
    const { fields, params } = validateParams('savings_account', { deposit: (req.body as any)?.amount });
    if (fields.deposit) throw validation({ amount: fields.deposit });
    return { interest: savingsInterest(params.deposit) };
  });

  app.post('/api/orders/quote', async (req) => {
    requirePermission(req, 'orders.write');
    const { product, params, fields } = parseBody(req);
    if (Object.keys(fields).length) throw validation(fields);
    return { lines: quoteLines(product, params), requiresApproval: requiresApproval(product, params), params };
  });

  app.get('/api/orders', async (req) => {
    const user = requirePermission(req, 'orders.read');
    const status = String((req.query as any)?.status ?? '');
    const where = user.role === 'admin' ? '1 = 1' : 'branch = ?';
    const params: any[] = user.role === 'admin' ? [] : [user.branch];
    let rows = all(`SELECT * FROM orders WHERE ${where} ORDER BY created_at DESC, id DESC`, ...params);
    if (status) rows = rows.filter((r) => r.status === status);
    return { items: rows.map(orderSummary) };
  });

  app.post('/api/orders', async (req, reply) => {
    const user = requirePermission(req, 'orders.write');
    const { body, product, params, fields } = parseBody(req);
    if (Object.keys(fields).length) throw validation(fields);
    const client = checkClient(user, Number(body.clientId));
    const year = new Date().getFullYear();
    const number = `OBJ-${year}-${String(nextCounter(`orders-${year}`)).padStart(6, '0')}`;
    if (body.draft && isSabotage('P14')) {
      reply.code(201);
      return { order: { id: 0, number, status: 'draft' } };
    }
    const now = nowIso();
    const orderId = run(
      `INSERT INTO orders (number, client_id, product, params, status, branch, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'draft', ?, ?, ?, ?)`,
      number, client.id, product, JSON.stringify(params), client.branch, user.id, now, now,
    );
    run('INSERT INTO order_history (order_id, status, user_id, at) VALUES (?, ?, ?, ?)', orderId, 'draft', user.id, now);
    reply.code(201);
    return { order: orderDetail(get('SELECT * FROM orders WHERE id = ?', orderId)!) };
  });

  app.get('/api/orders/:id', async (req) => {
    const user = requirePermission(req, 'orders.read');
    return { order: orderDetail(loadOrder(user, id(req))) };
  });

  app.put('/api/orders/:id', async (req) => {
    const user = requirePermission(req, 'orders.write');
    const row = loadOrder(user, id(req));
    if (row.status !== 'draft') throw new ApiError(400, 'INVALID_STATE', 'Upravit jde jen koncept.');
    const { body, product, params, fields } = parseBody(req);
    if (Object.keys(fields).length) throw validation(fields);
    if (body.draft && isSabotage('P14')) return { order: orderDetail(row) };
    const clientId = body.clientId ? checkClient(user, Number(body.clientId)).id : row.client_id;
    run('UPDATE orders SET client_id = ?, product = ?, params = ?, updated_at = ? WHERE id = ?',
      clientId, product, JSON.stringify(params), nowIso(), row.id);
    return { order: orderDetail(get('SELECT * FROM orders WHERE id = ?', row.id)!) };
  });

  app.post('/api/orders/:id/submit', async (req) => {
    const user = requirePermission(req, 'orders.write');
    const row = loadOrder(user, id(req));
    if (row.status !== 'draft') throw new ApiError(400, 'INVALID_STATE', 'Objednávku už nejde odeslat k podpisu.');
    if ((req.body as any)?.termsAccepted !== true) {
      throw validation({ termsAccepted: 'Bez souhlasu s obchodními podmínkami nelze pokračovat.' });
    }
    setStatus(row, 'awaiting_signature', user);
    return { order: orderDetail(get('SELECT * FROM orders WHERE id = ?', row.id)!) };
  });

  app.post('/api/orders/:id/sign', async (req) => {
    const user = requirePermission(req, 'orders.write');
    const row = loadOrder(user, id(req));
    if (row.status !== 'awaiting_signature') throw new ApiError(400, 'INVALID_STATE', 'Objednávka nečeká na podpis.');
    const signatureId = String((req.body as any)?.signatureId ?? '');
    const sig = findSignature(signatureId);
    if (!sig || sig.orderId !== row.id) throw new ApiError(400, 'INVALID_SIGNATURE', 'Podpis nebyl nalezen.');
    run('UPDATE orders SET signature_id = ?, signature_strokes = ? WHERE id = ?', signatureId, JSON.stringify(sig.strokes), row.id);
    const needsApproval = requiresApproval(row.product, JSON.parse(row.params));
    setStatus(row, needsApproval ? 'pending_approval' : 'completed', user);
    return { order: orderDetail(get('SELECT * FROM orders WHERE id = ?', row.id)!) };
  });

  app.get('/api/approvals', async (req) => {
    const user = requirePermission(req, 'orders.approve');
    const rows = all(`SELECT * FROM orders WHERE branch = ? AND status = 'pending_approval' ORDER BY created_at`, user.branch);
    return {
      items: rows.map((r) => ({
        ...orderSummary(r),
        lines: quoteLines(r.product, JSON.parse(r.params)),
        canApprove: r.created_by !== user.id || isBug('B15'),
      })),
    };
  });

  app.post('/api/orders/:id/approve', async (req) => {
    const user = requirePermission(req, 'orders.approve');
    let row = loadOrder(user, id(req));
    if (row.status !== 'pending_approval') throw new ApiError(400, 'INVALID_STATE', 'Objednávka nečeká na schválení.');
    if (row.created_by === user.id && !isBug('B15')) throw new ApiError(403, 'FOUR_EYES', 'Vlastní objednávku nelze schválit.');
    if (isSabotage('P12')) {
      // Approves the oldest pending order of the branch instead of the requested one.
      row = get(`SELECT * FROM orders WHERE branch = ? AND status = 'pending_approval' ORDER BY created_at, id LIMIT 1`, user.branch) ?? row;
    }
    if (!isSabotage('P20')) setStatus(row, 'completed', user);
    return { order: orderDetail(get('SELECT * FROM orders WHERE id = ?', row.id)!), message: `Objednávka ${row.number} byla schválena.` };
  });

  app.post('/api/orders/:id/reject', async (req) => {
    const user = requirePermission(req, 'orders.approve');
    const row = loadOrder(user, id(req));
    if (row.status !== 'pending_approval') throw new ApiError(400, 'INVALID_STATE', 'Objednávka nečeká na schválení.');
    if (row.created_by === user.id && !isBug('B15')) throw new ApiError(403, 'FOUR_EYES', 'Vlastní objednávku nelze zamítnout.');
    const reason = String((req.body as any)?.reason ?? '').trim();
    if (reason.length < 10) throw validation({ reason: 'Uveďte důvod zamítnutí (alespoň 10 znaků).' });
    run('UPDATE orders SET reject_reason = ? WHERE id = ?', reason, row.id);
    setStatus(row, 'rejected', user, reason);
    return { order: orderDetail(get('SELECT * FROM orders WHERE id = ?', row.id)!), message: `Objednávka ${row.number} byla zamítnuta.` };
  });

  app.post('/api/orders/:id/cancel', async (req) => {
    const user = requirePermission(req, 'orders.write');
    const row = loadOrder(user, id(req));
    if (!['draft', 'awaiting_signature'].includes(row.status)) throw new ApiError(400, 'INVALID_STATE', 'Objednávku už nejde zrušit.');
    setStatus(row, 'cancelled', user);
    return { order: orderDetail(get('SELECT * FROM orders WHERE id = ?', row.id)!) };
  });

  app.get('/api/documents/:id', async (req, reply) => {
    const user = requirePermission(req, 'clients.read');
    const doc = get('SELECT * FROM documents WHERE id = ?', id(req));
    if (!doc || isSabotage('P18')) throw notFound();
    const order = loadOrder(user, doc.order_id);
    const client = get('SELECT * FROM clients WHERE id = ?', doc.client_id)!;
    const pdf = await contractPdf({
      number: order.number,
      clientName: `${client.first_name} ${client.last_name}`,
      clientRc: formatRc(client.rc),
      clientAddress: `${client.street}, ${formatPsc(client.psc)} ${client.city}`,
      lines: quoteLines(order.product, JSON.parse(order.params)),
      completedAt: doc.created_at,
      signature: order.signature_strokes ? JSON.parse(order.signature_strokes) : [],
    });
    const filename = isBug('B19') ? 'smlouva-undefined.pdf' : doc.filename;
    reply.header('Content-Type', 'application/pdf');
    reply.header('Content-Disposition', `attachment; filename="${filename}"`);
    return reply.send(Buffer.from(pdf));
  });
}
