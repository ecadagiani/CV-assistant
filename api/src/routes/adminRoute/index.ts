import type { CookieOptions, Request, Response } from 'express';

import express from 'express';

import { IS_PRODUCTION } from '../../config.ts';
import {
  createSession,
  destroySession,
  isSessionLoginEnabled,
  SESSION_DURATION_MS,
} from '../../controllers/adminController/auth.ts';
import { loginBody } from '../../controllers/adminController/requestSchemas/index.ts';
import { logError } from '../../utils/logger.ts';
import { attemptAdminLogin } from '../adminAuth.ts';
import { actionsRouter } from './actions.ts';
import { sendError } from './errors.ts';
import {
  handleAdminError,
  preventCaching,
  readSessionToken,
  refuseCrossOriginWrites,
  requireAdmin,
  SESSION_COOKIE,
} from './middlewares.ts';
import { resourceRouter } from './resourceRouter/index.ts';

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  path: '/api/admin',
  sameSite: 'strict',
  secure: IS_PRODUCTION,
};

/** The routes under /api/admin. */
export const adminRouter = express.Router();

adminRouter.use(preventCaching, refuseCrossOriginWrites);
adminRouter.post('/session', login);

adminRouter.use(requireAdmin);

adminRouter.get('/session', (_req, res) => {
  res.status(204).end();
});

adminRouter.delete('/session', (req, res) => {
  destroySession(readSessionToken(req.headers.cookie));
  res.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
  res.status(204).end();
});

// before `/:resource`, which would catch /meta and /stats
adminRouter.use(actionsRouter);
adminRouter.use(resourceRouter);

adminRouter.use(handleAdminError);

async function login(req: Request, res: Response): Promise<void> {
  const ip = req.ip ?? 'undefined';
  if (!isSessionLoginEnabled()) {
    logError({}, `Admin login unavailable from IP ${ip}: ADMIN_PASSWORD has fewer than 16 characters`);
    sendError(res, 503, 'Login disabled: ADMIN_PASSWORD must have at least 16 characters in production');
    return;
  }
  const outcome = await attemptAdminLogin(ip, loginBody.safeParse(req.body).data, 'session');
  switch (outcome.status) {
    case 'accepted':
      // the browser may still hold the cookie of an older session
      destroySession(readSessionToken(req.headers.cookie));
      res.cookie(SESSION_COOKIE, createSession(), { ...COOKIE_OPTIONS, maxAge: SESSION_DURATION_MS });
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
