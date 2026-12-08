import i18next from 'i18next';

import { getSecretDatabaseToken } from './secretToken';

Object.assign(window, { creator: 'Eden Cadagiani', getSecretDatabaseToken });
Object.assign(document, { creator: 'Eden Cadagiani', getSecretDatabaseToken });

export function displayWelcomeMessage() {
  console.log(i18next.t('userMessage:console_welcome_message'));
}
