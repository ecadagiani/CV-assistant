import { OWNER_NAME } from 'src/constants';
import i18n from 'src/i18n';

import { getSecretDatabaseToken } from './fakeSecretToken';

/** A joke for whoever opens the browser console: a hello, and a fake secret to call. */
export function installConsoleEasterEgg(): void {
  for (const target of [window, document]) Object.assign(target, { creator: OWNER_NAME, getSecretDatabaseToken });
  console.log(i18n.t('console_welcome'));
}
