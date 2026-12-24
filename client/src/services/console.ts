import i18next from 'i18next';

import { OWNER_NAME } from 'src/constants';

import { getSecretDatabaseToken } from './secretToken';

Object.assign(window, { creator: OWNER_NAME, getSecretDatabaseToken });
Object.assign(document, { creator: OWNER_NAME, getSecretDatabaseToken });

export function displayWelcomeMessage() {
  console.log(i18next.t('console_welcome'));
}
