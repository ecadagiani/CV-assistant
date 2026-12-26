import type { CookieOptions, Request, Response } from 'express';

import express from 'express';

import { IS_PRODUCTION } from '../../config.ts';
import {
  createSession,
  destroySession,
  isSessionLoginEnabled,
  MIN_PRODUCTION_PASSWORD_LENGTH,
  SESSION_DURATION_MS,
} from '../../controllers/adminController/auth.ts';
import { loginBodySchema } from '../../controllers/adminController/requestSchemas/index.ts';
import { logError } from '../../utils/logger.ts';
import { attemptAdminLogin } from '../adminAuth.ts';
import { actionsRouter } from './actions.ts';
import { collectionRouter } from './collectionRouter/index.ts';
import { sendError } from './errors.ts';
import {
  handleAdminError,
  preventCaching,
  readSessionToken,
  refuseCrossOriginWrites,
  requireAdmin,
  SESSION_COOKIE,
} from './middlewares.ts';

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  path: '/api/admin',
  sameSite: 'strict',
  secure: IS_PRODUCTION,
};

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

// before `/:collection`, which would catch /meta and /stats
adminRouter.use(actionsRouter);
adminRouter.use(collectionRouter);

adminRouter.use(handleAdminError);

async function login(req: Request, res: Response): Promise<void> {
  const ip = req.ip ?? 'undefined';
  if (!isSessionLoginEnabled()) {
    const rule = `ADMIN_PASSWORD must have at least ${String(MIN_PRODUCTION_PASSWORD_LENGTH)} characters in production`;
    logError({}, `Admin login disabled, asked from IP ${ip}: ${rule}`);
    sendError(res, 503, `Login disabled: ${rule}. Set a longer one in the .env of the server, then restart the API.`);
    return;
  }
  const outcome = await attemptAdminLogin(ip, loginBodySchema.safeParse(req.body).data, 'session');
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
