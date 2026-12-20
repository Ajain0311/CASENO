import type { IncomingMessage, ServerResponse } from 'node:http';
export function handle(req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void): void;
