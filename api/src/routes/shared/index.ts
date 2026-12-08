import type { RequestHandler } from 'express';

import basicAuth from 'express-basic-auth';

import { ADMIN_PASSWORD, ADMIN_USER } from '../../config/index.ts';

/** Asks for the basic auth of the admin, for a route. */
export function adminAuth(): RequestHandler {
  return basicAuth({
    // Both variables are set wherever the API runs. Unset, they stay what they were before the types:
    // a user named "undefined" with an undefined password.
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- see above: String() would accept the password "undefined"
    users: { [String(ADMIN_USER)]: ADMIN_PASSWORD! },
  });
}

/** The `message` of what a route caught, for its error response: undefined when it has none. */
export function errorMessage(error: unknown): unknown {
  return (error as { message?: unknown }).message;
}
