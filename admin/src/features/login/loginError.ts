import { AdminApiError } from 'src/services/api';

/** A delay in words: seconds under a minute, else the next whole minute. */
function formatDelay(seconds: number): string {
  const [count, unit] =
    seconds < 60 ? [Math.max(1, Math.ceil(seconds)), 'second'] : [Math.ceil(seconds / 60), 'minute'];
  return `${count} ${unit}${count > 1 ? 's' : ''}`;
}

/** Why the login failed, and what to do about it. */
export function loginError(error: unknown): string {
  if (!(error instanceof AdminApiError)) return String(error);
  switch (error.status) {
    case 0:
      return 'The admin API cannot be reached. Check that the API is running, then try again.';
    case 401:
      return 'Wrong username or password.';
    case 429:
      return error.retryAfter === undefined
        ? 'Too many failed attempts from this IP. Try again later.'
        : `Too many failed attempts from this IP. Try again in ${formatDelay(error.retryAfter)}.`;
    case 503:
      return 'Sign-in is disabled: in production, ADMIN_PASSWORD must have at least 16 characters. Set a longer one in the .env of the server, then restart the API.';
    default:
      return error.message;
  }
}
