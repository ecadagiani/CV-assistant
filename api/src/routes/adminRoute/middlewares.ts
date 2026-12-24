import type { ErrorRequestHandler, RequestHandler } from 'express';

import { hasSession } from '../../controllers/adminController/auth.ts';
import { logError } from '../../utils/logger.ts';
import { sendError } from './errors.ts';

export const SESSION_COOKIE = 'admin_session';

const READ_METHODS = ['GET', 'HEAD'];

/** Reads the session cookie by hand: its token is base64url, with nothing to decode. */
export function readSessionToken(cookieHeader: string | undefined): string | undefined {
  const cookies = cookieHeader?.split(';').map((cookie) => cookie.trim()) ?? [];
  const prefix = `${SESSION_COOKIE}=`;
  return cookies.find((cookie) => cookie.startsWith(prefix))?.slice(prefix.length);
}

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (hasSession(readSessionToken(req.headers.cookie))) next();
  else sendError(res, 401, 'Not logged in');
};

export const preventCaching: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

/** Refuses a write sent by a page of another site. A proxy in front of the API must keep the `Host` of the page. */
export const refuseCrossOriginWrites: RequestHandler = (req, res, next) => {
  const { host, origin } = req.headers;
  if (READ_METHODS.includes(req.method) || origin === undefined || isSameHost(origin, host)) {
    next();
    return;
  }
  logError({}, `Admin request refused: Origin ${origin} for Host ${String(host)}, from IP ${String(req.ip)}`);
  sendError(res, 403, 'Cross-origin request refused');
};

export function isSameHost(origin: string, host: string | undefined): boolean {
  // a sandboxed page sends `Origin: null`
  return URL.canParse(origin) && new URL(origin).host === host?.toLowerCase();
}

/** Answers for the routes of the admin when they throw. */
export const handleAdminError: ErrorRequestHandler = (error: unknown, req, res, next) => {
  logError({ withStdOut: true }, `Admin route error: ${req.method} ${req.originalUrl}`, error);
  if (res.headersSent) {
    next(error);
    return;
  }
  sendError(res, 500, error instanceof Error ? error.message : 'Internal error');
};
