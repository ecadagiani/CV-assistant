import _ from 'lodash';
import { readFileSync } from 'node:fs';

import { FRONT_URL } from '../../config/index.ts';

/** Built from `email/emails/NewContactSimple.tsx` by `npm run build` in `email/`, and committed. */
// eslint-disable-next-line security/detect-non-literal-fs-filename -- path built by the code, not by a visitor
const TEMPLATE = readFileSync(new URL(import.meta.resolve('@cv-assistant/email/dist/NewContactSimple.html')), 'utf8');

type ContactEmail = {
  body: string;
  email: string | undefined;
  name: string | undefined;
  userId: string;
};

/**
 * Escapes a value for HTML exactly once: the fields of the contact form arrive already escaped by
 * validateUserMessage, any other value arrives raw.
 */
function escapeOnce(value: string | undefined): string {
  return _.escape(_.unescape(value ?? ''));
}

/** The HTML of the email that tells the owner of the CV about a message of the contact form. */
export function renderContactEmail(contact: ContactEmail): string {
  const values: Record<string, string> = {
    // an email client ignores the line breaks of the text
    body: escapeOnce(contact.body).replaceAll('\n', '<br />'),
    conversationsLink: escapeOnce(`${FRONT_URL}?userId="${contact.userId}"&allConversations=true&incognito=true`),
    email: escapeOnce(contact.email),
    name: escapeOnce(contact.name),
  };
  // one pass: a value that holds a placeholder is not filled again
  return TEMPLATE.replaceAll(/\{\{(?<key>\w+)\}\}/gu, (placeholder, key: string) => values[key] ?? placeholder);
}
