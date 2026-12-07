import type { Response } from 'express';
import { SECURITY_POLICY } from '@caseno/config';
import { getServerEnv } from '../config/index.js';

export function setSessionCookie(
  res: Response,
  rawSessionToken: string,
  maxAgeSeconds = SECURITY_POLICY.session.expirationSeconds,
): void {
  const env = getServerEnv();
  const isProd = env.NODE_ENV === 'production';

  res.cookie(SECURITY_POLICY.session.cookieName, rawSessionToken, {
    httpOnly: SECURITY_POLICY.session.httpOnly,
    secure: isProd,
    sameSite: SECURITY_POLICY.session.sameSite,
    path: SECURITY_POLICY.session.cookiePath,
    maxAge: maxAgeSeconds * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  const env = getServerEnv();
  const isProd = env.NODE_ENV === 'production';

  res.clearCookie(SECURITY_POLICY.session.cookieName, {
    httpOnly: SECURITY_POLICY.session.httpOnly,
    secure: isProd,
    sameSite: SECURITY_POLICY.session.sameSite,
    path: SECURITY_POLICY.session.cookiePath,
  });
}

export function readCookieFromHeader(
  cookieHeader: string | undefined,
  cookieName: string,
): string | null {
  if (!cookieHeader) {
    return null;
  }

  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIndex = pair.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const name = pair.slice(0, eqIndex).trim();
    if (name === cookieName) {
      const value = pair.slice(eqIndex + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }

  return null;
}
