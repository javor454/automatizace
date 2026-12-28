// In-memory signature store shared by the Sign server and Barkleys (same process).
import { randomBytes } from 'node:crypto';

type Signature = { id: string; orderId: number; createdAt: string };
const signatures = new Map<string, Signature>();

export function addSignature(orderId: number): Signature {
  const sig = { id: `sig_${randomBytes(8).toString('hex')}`, orderId, createdAt: new Date().toISOString() };
  signatures.set(sig.id, sig);
  return sig;
}

export function findSignature(id: string): Signature | undefined {
  return signatures.get(id);
}

export function clearSignatures() {
  signatures.clear();
}
