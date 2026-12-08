import { AdminApiError } from 'src/services/api';

/** "45 seconds", "15 minutes": the delay of a Retry-After header, rounded up to the minute past one minute. */
export function formatDelay(seconds: number): string {
  if (seconds < 60) return `${String(Math.max(1, Math.ceil(seconds)))} second${seconds > 1 ? 's' : ''}`;
  const minutes = Math.ceil(seconds / 60);
  return `${String(minutes)} minute${minutes > 1 ? 's' : ''}`;
}

/** Why a login failed, and what to do about it. */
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
