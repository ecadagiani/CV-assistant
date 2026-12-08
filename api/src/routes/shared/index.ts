import type { RequestHandler } from 'express';

import { checkCredentials } from '../../controllers/adminController/auth/index.ts';
import rateLimiters from '../../infra/rateLimiters/index.ts';
import { logError, logInfo } from '../../utils/logger/index.ts';

type Credentials = { password: string; username: string };

/** What an admin login attempt gave: `missing` when the request presented no credentials. */
export type AdminLoginOutcome =
  { retryAfter: number; status: 'blocked' } | { status: 'accepted' } | { status: 'missing' } | { status: 'refused' };

/**
 * Checks admin credentials under the per-IP limit of failed logins, and logs the outcome with the IP.
 * Only wrong credentials count as a failure; a success forgets the failures of the IP.
 *
 * @param via Where the attempt comes from, for the log: `session` or `basic auth`.
 */
export async function attemptAdminLogin(
  ip: string,
  credentials: Credentials | undefined,
  via: string,
): Promise<AdminLoginOutcome> {
  const { adminLoginPerIp } = rateLimiters;
  const retryAfter = await adminLoginPerIp.isBlocked(ip);
  if (retryAfter !== undefined) {
    void logError({}, `Admin login blocked (${via}) from IP ${ip}, for ${String(retryAfter)} more seconds`);
    return { retryAfter, status: 'blocked' };
  }
  if (!credentials) return { status: 'missing' };
  if (!checkCredentials(credentials.username, credentials.password)) {
    await adminLoginPerIp.fail(ip);
    void logError({}, `Admin login refused (${via}) from IP ${ip}`);
    return { status: 'refused' };
  }
  await adminLoginPerIp.succeed(ip);
  void logInfo({}, `Admin login accepted (${via}) from IP ${ip}`);
  return { status: 'accepted' };
}

/** The credentials of an `Authorization: Basic` header, undefined when it is absent or malformed. */
function readBasicAuth(header: string | undefined): Credentials | undefined {
  const [scheme, encoded] = header?.split(' ') ?? [];
  if (scheme?.toLowerCase() !== 'basic' || !encoded) return undefined;
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  const separator = decoded.indexOf(':');
  if (separator === -1) return undefined;
  return { password: decoded.slice(separator + 1), username: decoded.slice(0, separator) };
}

/**
 * Asks for the basic auth of the admin, for a route called by the scheduled workflows: 429 with
 * Retry-After for a blocked IP, 401 with WWW-Authenticate otherwise. The 16-character rule of the
 * session login does not apply here.
 */
export function adminAuth(): RequestHandler {
  return (req, res, next) => {
    attemptAdminLogin(req.ip ?? 'undefined', readBasicAuth(req.headers.authorization), 'basic auth')
      .then((outcome) => {
        if (outcome.status === 'accepted') {
          next();
          return;
        }
        if (outcome.status === 'blocked') {
          res.status(429).set('Retry-After', String(outcome.retryAfter)).end();
          return;
        }
        res.status(401).set('WWW-Authenticate', 'Basic realm="admin"').end();
      })
      .catch(next);
  };
}

/** The `message` of what a route caught, for its error response: undefined when it has none. */
export function errorMessage(error: unknown): unknown {
  return (error as { message?: unknown }).message;
}
