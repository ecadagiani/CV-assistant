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

/** The HTML of the email that tells the owner of the CV about a message of the contact form. */
export function renderContactEmail(contact: ContactEmail): string {
  // the fields arrive as the visitor typed them: this is where they become HTML
  const values: Record<string, string> = {
    // an email client ignores the line breaks of the text
    body: _.escape(contact.body).replaceAll('\n', '<br />'),
    conversationsLink: _.escape(`${FRONT_URL}?userId="${contact.userId}"&allConversations=true&incognito=true`),
    email: _.escape(contact.email),
    name: _.escape(contact.name),
  };
  // one pass: a value that holds a placeholder is not filled again
  return TEMPLATE.replaceAll(/\{\{(?<key>\w+)\}\}/gu, (placeholder, key: string) => values[key] ?? placeholder);
}
