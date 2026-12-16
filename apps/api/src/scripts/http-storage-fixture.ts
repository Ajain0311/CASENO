import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

// Loopback fixture for the Supabase Storage HTTP contract. No cloud credentials.
export async function startStorageFixture() {
  const objects = new Map<string, Buffer>();
  const tickets = new Map<string, { key: string; method: string }>();
  const server = createServer(async (req, res) => {
    const reply = (code: number, body: object = {}) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    try {
      const path = new URL(req.url ?? '/', 'http://localhost').pathname;
      const ticket = tickets.get(path);
      const read = async () => {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 1024 * 1024) throw new Error('Fixture object too large');
          chunks.push(chunk);
        }
        return Buffer.concat(chunks);
      };
      if (ticket && ticket.method === req.method) {
        if (ticket.method === 'PUT') {
          objects.set(ticket.key, await read());
          tickets.delete(path);
          return reply(200);
        }
        const body = objects.get(ticket.key);
        if (!body) return reply(404);
        res.writeHead(200, { 'content-type': 'image/png' });
        return res.end(body);
      }
      if (req.headers.apikey !== 'ci-loopback-storage') return reply(403);
      const prefix = '/storage/v1/object/';
      if (!path.startsWith(prefix)) return reply(404);
      const key = path.slice(prefix.length);
      if (req.method === 'POST' && /^(upload\/)?sign\//.test(key)) {
        const token = '/' + randomUUID();
        tickets.set(token, { key: key.replace(/^(upload\/)?sign\//, ''), method: key.startsWith('upload/') ? 'PUT' : 'GET' });
        return reply(200, { signedUrl: 'http://127.0.0.1:47123' + token });
      }
      if (req.method === 'PUT') {
        objects.set(key, await read());
        return reply(200);
      }
      if (req.method === 'DELETE') {
        for (const item of JSON.parse((await read()).toString()).prefixes) objects.delete(key + '/' + item);
        return reply(200);
      }
      const data = objects.get(key.replace(/^(info\/)?authenticated\//, ''));
      if (!data) return reply(404);
      if (key.startsWith('info/')) return reply(200, { metadata: { size: data.length, mimetype: 'image/png' } });
      return res.end(data);
    } catch {
      return reply(400);
    }
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(47123, '127.0.0.1', resolve);
  });
  return () => { server.close(); server.closeAllConnections(); };
}
