import { configDB, setup } from './auth.mjs';
import { resolve } from 'node:path';
process.umask(0o077);
if (!process.env.CONSOLE_STATE || process.stdin.isTTY)
  throw Error('Set CONSOLE_STATE and pipe a password from a hidden prompt.');
const db = configDB(resolve(process.env.CONSOLE_STATE));
let password = '';
for await (const part of process.stdin) password += part;
await setup(db, password.replace(/\r?\n$/, ''));
db.close();
console.log('Owner initialized. Complete authenticator setup on first sign-in.');
