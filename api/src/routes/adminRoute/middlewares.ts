import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';

import type { AdminWriteError } from '../../contract/admin.ts';

import { hasSession } from '../../controllers/adminController/auth/index.ts';
import { logError } from '../../utils/logger/index.ts';

/** The session cookie, scoped to the admin routes. */
export const ADMIN_SESSION_COOKIE = 'admin_session';
export const ADMIN_COOKIE_PATH = '/api/admin';

const SAFE_METHODS = new Set(['GET', 'HEAD']);

/** The value of a cookie in a `Cookie` header, read by hand: undefined when absent. */
export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const pair of header?.split(';') ?? []) {
    const separator = pair.indexOf('=');
    if (separator !== -1 && pair.slice(0, separator).trim() === name) {
      const value = pair.slice(separator + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return undefined;
}

/** The session token the request presents, undefined without the cookie. */
export function readSessionToken(req: Request): string | undefined {
  return readCookie(req.headers.cookie, ADMIN_SESSION_COOKIE);
}

/**
 * Wraps an async handler so that its rejection reaches the error middleware of the router: Express 4
 * ignores the promise, and Node stops the process on an unhandled rejection.
 */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

/** No cache, browser or proxy, keeps an admin response. */
export const noStore: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

/**
 * 403 for a request other than GET or HEAD whose `Origin` names another host than `Host`. Behind nginx
 * and behind the Vite proxy of the admin in dev, `Host` carries the host of the page.
 */
export const sameOriginWrites: RequestHandler = (req, res, next) => {
  const { origin } = req.headers;
  if (SAFE_METHODS.has(req.method) || origin === undefined) {
    next();
    return;
  }
  let originHost: string | undefined;
  try {
    originHost = new URL(origin).host;
  } catch {
    // `Origin: null` (sandboxed page, file URL) or garbage: another origin
  }
  if (originHost === undefined || originHost !== req.headers.host?.toLowerCase()) {
    void logError(
      {},
      `Admin request refused: Origin ${origin} for Host ${String(req.headers.host)}, from IP ${String(req.ip)}`,
    );
    res.status(403).json({ error: 'Cross-origin request refused' } satisfies AdminWriteError);
    return;
  }
  next();
};

/** 401 without a valid session cookie. */
export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!hasSession(readSessionToken(req))) {
    res.status(401).json({ error: 'Not logged in' } satisfies AdminWriteError);
    return;
  }
  next();
};

/** Last middleware of the admin router: logs the error, then answers 500 `{ error }`. */
export const handleAdminError: ErrorRequestHandler = (error: unknown, req, res, next) => {
  void logError({ withStdOut: true }, `Admin route error: ${req.method} ${req.originalUrl}`, error);
  if (res.headersSent) {
    next(error);
    return;
  }
  const message = error instanceof Error ? error.message : 'Internal error';
  res.status(500).json({ error: message } satisfies AdminWriteError);
};
