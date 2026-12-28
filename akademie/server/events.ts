// Server-sent events: live progress of runs, celebrations and state changes.
import type { FastifyReply } from 'fastify';

const clients = new Set<FastifyReply>();

export function subscribe(reply: FastifyReply) {
  reply.raw.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  reply.raw.write(': connected\n\n');
  clients.add(reply);
  reply.raw.on('close', () => clients.delete(reply));
}

export function emit(type: string, data: unknown) {
  const payload = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const c of clients) c.raw.write(payload);
}
