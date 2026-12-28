import { randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { get, run, nowIso, type Row } from './db.ts';
import { isBug, isSabotage } from './flags.ts';

export const SESSION_COOKIE = 'barkleys_session';

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

export const forbidden = () => new ApiError(403, 'FORBIDDEN', 'Přístup odepřen.');
export const notFound = () => new ApiError(404, 'NOT_FOUND', 'Záznam nenalezen.');
export const validation = (fields: Record<string, string>) =>
  new ApiError(400, 'VALIDATION', 'Formulář obsahuje chyby.', fields);

export type User = {
  id: number; login: string; firstName: string; lastName: string;
  role: 'advisor' | 'manager' | 'admin'; branch: string | null; status: string;
};

// Public user shape — never includes password data (AC-API-08).
export function toUser(row: Row): User {
  return {
    id: row.id, login: row.login, firstName: row.first_name, lastName: row.last_name,
    role: row.role, branch: row.branch, status: row.status,
  };
}

export function permissionsFor(user: User): string[] {
  const p: string[] = [];
  if (user.role === 'advisor' || user.role === 'manager') p.push('clients.read', 'clients.write', 'orders.read', 'orders.write');
  if (user.role === 'manager') p.push('orders.approve');
  if (user.role === 'advisor' && isBug('B14')) p.push('orders.approve');
  if (user.role === 'admin') {
    p.push('users.manage');
    if (isSabotage('P15')) p.push('clients.read', 'orders.read');
  }
  return p;
}

export function createSession(userId: number): string {
  const token = randomBytes(24).toString('hex');
  run('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)', token, userId, nowIso());
  return token;
}

export function destroySession(token: string | undefined) {
  if (token) run('DELETE FROM sessions WHERE token = ?', token);
}

export function currentUser(req: FastifyRequest): User | null {
  const token = req.cookies[SESSION_COOKIE];
  if (!token) return null;
  const row = get(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`, token,
  );
  if (!row || (row.status !== 'active' && !isBug('B01'))) return null;
  return toUser(row);
}

export function requireUser(req: FastifyRequest): User {
  const user = currentUser(req);
  if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Nejste přihlášeni.');
  return user;
}

export function requirePermission(req: FastifyRequest, permission: string): User {
  const user = requireUser(req);
  if (!permissionsFor(user).includes(permission)) throw forbidden();
  return user;
}

export function setSessionCookie(reply: FastifyReply, token: string) {
  reply.setCookie(SESSION_COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax' });
}
