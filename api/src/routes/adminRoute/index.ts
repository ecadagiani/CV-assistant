import type { CookieOptions, Request, Response } from 'express';

import express from 'express';

import type { AdminWriteError } from '../../contract/admin.ts';

import { IS_PRODUCTION } from '../../config/index.ts';
import {
  createSession,
  destroySession,
  isSessionLoginEnabled,
  SESSION_DURATION_MS,
} from '../../controllers/adminController/auth/index.ts';
import { logError } from '../../utils/logger/index.ts';
import { attemptAdminLogin } from '../shared/index.ts';
import {
  ADMIN_COOKIE_PATH,
  ADMIN_SESSION_COOKIE,
  asyncHandler,
  handleAdminError,
  noStore,
  readSessionToken,
  requireAdmin,
  sameOriginWrites,
} from './middlewares.ts';

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  path: ADMIN_COOKIE_PATH,
  sameSite: 'strict',
  secure: IS_PRODUCTION,
};

/** The credentials of a login body, undefined unless both are strings. */
function readLoginBody(body: unknown): { password: string; username: string } | undefined {
  if (typeof body !== 'object' || body === null) return undefined;
  const { password, username } = body as Record<string, unknown>;
  return typeof password === 'string' && typeof username === 'string' ? { password, username } : undefined;
}

function sendError(res: Response, status: number, error: string): void {
  res.status(status).json({ error } satisfies AdminWriteError);
}

/** POST /api/admin/session { username, password }: 204 with the session cookie, 400, 401, 429 or 503. */
async function login(req: Request, res: Response): Promise<void> {
  const ip = req.ip ?? 'undefined';
  if (!isSessionLoginEnabled()) {
    void logError({}, `Admin login unavailable from IP ${ip}: ADMIN_PASSWORD has fewer than 16 characters`);
    sendError(res, 503, 'Login disabled: ADMIN_PASSWORD must have at least 16 characters in production');
    return;
  }
  const outcome = await attemptAdminLogin(ip, readLoginBody(req.body), 'session');
  switch (outcome.status) {
    case 'accepted':
      // the session the browser held before, if any, ends with the new login
      destroySession(readSessionToken(req));
      res.cookie(ADMIN_SESSION_COOKIE, createSession(), { ...COOKIE_OPTIONS, maxAge: SESSION_DURATION_MS });
      res.status(204).end();
      return;
    case 'blocked':
      res.set('Retry-After', String(outcome.retryAfter));
      sendError(res, 429, 'Too many failed logins from this IP');
      return;
    case 'missing':
      sendError(res, 400, 'The username and the password must be strings');
      return;
    case 'refused':
      sendError(res, 401, 'Wrong username or password');
      return;
  }
}

/** Mounted under /api/admin. Every response is `no-store`, and a cross-origin write is refused. */
const adminRouter = express.Router();
adminRouter.use(noStore, sameOriginWrites);

adminRouter.post('/session', asyncHandler(login));

// every route declared below needs a session
adminRouter.use(requireAdmin);

adminRouter.get('/session', (_req, res) => {
  res.status(204).end();
});

adminRouter.delete('/session', (req, res) => {
  destroySession(readSessionToken(req));
  res.clearCookie(ADMIN_SESSION_COOKIE, COOKIE_OPTIONS);
  res.status(204).end();
});

// the resource routers are mounted here, before the error middleware, which must stay last
adminRouter.use(handleAdminError);

export default adminRouter;
