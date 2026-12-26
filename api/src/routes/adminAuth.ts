import type { NextFunction, Request, Response } from 'express';

import { checkCredentials } from '../controllers/adminController/auth.ts';
import { rateLimiters } from '../infra/rateLimiters.ts';
import { logError, logInfo } from '../utils/logger.ts';

type Credentials = { password: string; username: string };

export type AdminLoginOutcome =
  | {
      /** In seconds. */
      retryAfter: number;
      status: 'blocked';
    }
  | { status: 'accepted' | 'missing' | 'refused' };

/** Checks and logs an attempt to log in as the admin. `via` says in the log where it comes from. */
export async function attemptAdminLogin(
  ip: string,
  credentials: Credentials | undefined,
  via: 'basic auth' | 'session',
): Promise<AdminLoginOutcome> {
  const retryAfter = await rateLimiters.adminLoginPerIp.secondsBlocked(ip);
  if (retryAfter !== undefined) {
    logError({}, `Admin login blocked (${via}) from IP ${ip}, for ${String(retryAfter)} more seconds`);
    return { retryAfter, status: 'blocked' };
  }
  if (!credentials) return { status: 'missing' };
  if (!checkCredentials(credentials.username, credentials.password)) {
    await rateLimiters.adminLoginPerIp.recordFailure(ip);
    logError({}, `Admin login refused (${via}) from IP ${ip}`);
    return { status: 'refused' };
  }
  await rateLimiters.adminLoginPerIp.forgetFailures(ip);
  logInfo({}, `Admin login accepted (${via}) from IP ${ip}`);
  return { status: 'accepted' };
}

/** Guards the routes that the scheduled workflows call, which send the credentials of the admin each time. */
export async function requireBasicAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const credentials = readBasicAuth(req.headers.authorization);
  const outcome = await attemptAdminLogin(req.ip ?? 'undefined', credentials, 'basic auth');
  if (outcome.status === 'blocked') {
    res.status(429).set('Retry-After', String(outcome.retryAfter)).end();
    return;
  }
  if (outcome.status !== 'accepted') {
    res.status(401).set('WWW-Authenticate', 'Basic realm="admin"').end();
    return;
  }
  next();
}

/** Undefined when the header is absent or malformed. */
function readBasicAuth(header: string | undefined): Credentials | undefined {
  const [scheme, encoded] = header?.split(' ') ?? [];
  if (scheme?.toLowerCase() !== 'basic' || !encoded) return undefined;
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator === -1) return undefined;
  return { password: decoded.slice(separator + 1), username: decoded.slice(0, separator) };
}
