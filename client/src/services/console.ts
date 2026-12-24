/** What a curious visitor finds in the console of the browser. */
import i18next from 'i18next';

import { OWNER_NAME } from 'src/constants';

import { getSecretDatabaseToken } from './secretToken';

for (const target of [window, document]) Object.assign(target, { creator: OWNER_NAME, getSecretDatabaseToken });

export function displayWelcomeMessage() {
  console.log(i18next.t('console_welcome'));
}
