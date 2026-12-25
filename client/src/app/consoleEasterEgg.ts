import { OWNER_NAME } from 'src/constants';
import i18n from 'src/i18n';

/**
 * A joke: there is no secret, it opens a music video. The address is in base64, because the console shows the code of a
 * function.
 */
function getSecretDatabaseToken(): void {
  window.location.href = atob('aHR0cHM6Ly93d3cueW91dHViZS5jb20vd2F0Y2g/dj1kUXc0dzlXZ1hjUQ==');
}

/** Greets whoever opens the console of the browser, and leaves them a fake secret to call. */
export function installConsoleEasterEgg(): void {
  for (const target of [window, document]) Object.assign(target, { creator: OWNER_NAME, getSecretDatabaseToken });
  console.log(i18n.t('console_welcome'));
}
