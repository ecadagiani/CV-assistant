import i18next from 'i18next';

import { RESUME_NAME } from 'src/constants';

import { getSecretDatabaseToken } from './secretToken';

Object.assign(window, { creator: RESUME_NAME, getSecretDatabaseToken });
Object.assign(document, { creator: RESUME_NAME, getSecretDatabaseToken });

export function displayWelcomeMessage() {
  console.log(i18next.t('console_welcome'));
}
