import type { FastifyInstance } from 'fastify';
import { get } from '../db.ts';
import { isBug, isSabotage } from '../flags.ts';
import { verifyPassword } from '../domain/password.ts';
import {
  ApiError, SESSION_COOKIE, createSession, destroySession, permissionsFor, requireUser, setSessionCookie, toUser, type User,
} from '../auth.ts';

// P08 replaces the first name used in the header greeting.
const greetingUser = (user: User): User => (isSabotage('P08') ? { ...user, firstName: 'uživateli' } : user);

export default async function authRoutes(app: FastifyInstance) {
  app.post('/api/auth/login', async (req, reply) => {
    const body = (req.body ?? {}) as { login?: string; password?: string };
    const login = String(body.login ?? '').trim();
    const password = String(body.password ?? '');
    const fields: Record<string, string> = {};
    if (!login) fields.login = 'Vyplňte uživatelské jméno.';
    if (!password) fields.password = 'Vyplňte heslo.';
    if (Object.keys(fields).length) throw new ApiError(400, 'VALIDATION', 'Formulář obsahuje chyby.', fields);

    const row = get('SELECT * FROM users WHERE lower(login) = lower(?)', login);
    const passwordOk = row && verifyPassword(password, row.password_hash) && !isSabotage('P01');
    if (!row || !passwordOk) {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Nesprávné uživatelské jméno nebo heslo.');
    }
    if (row.status === 'blocked' && !isBug('B01')) {
      throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Účet je zablokovaný. Kontaktujte administrátora.');
    }
    setSessionCookie(reply, createSession(row.id));
    const user = toUser(row);
    return { user: greetingUser(user), permissions: permissionsFor(user) };
  });

  app.post('/api/auth/logout', async (req, reply) => {
    destroySession(req.cookies[SESSION_COOKIE]);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', async (req) => {
    const user = requireUser(req);
    return { user: greetingUser(user), permissions: permissionsFor(user) };
  });
}
