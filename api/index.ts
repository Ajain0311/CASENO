import type { IncomingMessage, ServerResponse } from 'node:http';

type RequestHandler = (req: IncomingMessage, res: ServerResponse) => void;
let cachedAppPromise: Promise<RequestHandler> | undefined;

async function getApp(): Promise<RequestHandler> {
  if (!cachedAppPromise) {
    cachedAppPromise = import('../apps/api/dist/app.js').then(
      (mod) => mod.default as unknown as RequestHandler,
    );
  }
  return cachedAppPromise;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const app = await getApp();
  app(req, res);
}
