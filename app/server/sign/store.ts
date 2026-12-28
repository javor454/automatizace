// In-memory signature store shared by the Sign server and Barkleys (same process).
import { randomBytes } from 'node:crypto';

export type Strokes = [number, number][][];
type Signature = { id: string; orderId: number; strokes: Strokes; createdAt: string };
const signatures = new Map<string, Signature>();

export function addSignature(orderId: number, strokes: Strokes = []): Signature {
  const sig = { id: `sig_${randomBytes(8).toString('hex')}`, orderId, strokes, createdAt: new Date().toISOString() };
  signatures.set(sig.id, sig);
  return sig;
}

export function findSignature(id: string): Signature | undefined {
  return signatures.get(id);
}

export function clearSignatures() {
  signatures.clear();
}
