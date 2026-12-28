import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';

// Low cost params: this is a training app, reset must stay under 2 s (AC-TECH-09).
const OPTS = { N: 1024, r: 8, p: 1 };

export function hashPassword(password: string): string {
  const salt = randomBytes(8).toString('hex');
  const hash = scryptSync(password, salt, 32, OPTS).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [, salt, hash] = stored.split('$');
  const candidate = scryptSync(password, salt, 32, OPTS);
  return timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
}
