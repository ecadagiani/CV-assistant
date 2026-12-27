import { chatLink } from '@cv-assistant/contract/chatLink.ts';
import _ from 'lodash';
import { readFileSync } from 'node:fs';

import { FRONT_URL } from '../../config.ts';

export type ContactMessage = { body: string; email: string; name: string; userSecret: string };

/** Built from `email/emails/NewContactSimple.tsx` by `npm run build` in `email/`, and committed. */
// eslint-disable-next-line security/detect-non-literal-fs-filename -- path built by the code, not by a visitor
const TEMPLATE = readFileSync(new URL(import.meta.resolve('@cv-assistant/email/dist/NewContactSimple.html')), 'utf8');

/** The HTML email of a contact message, with a link to the conversations of its author. */
export function renderContactEmail({ body, email, name, userSecret }: ContactMessage): string {
  // the fields are the raw text of a visitor: they become HTML here
  const values: Record<string, string> = {
    // an email client ignores the line breaks of a text
    body: _.escape(body).replaceAll('\n', '<br />'),
    conversationsLink: _.escape(chatLink(FRONT_URL, userSecret)),
    email: _.escape(email),
    name: _.escape(name),
  };
  // in one pass, so that a value cannot hold a placeholder
  return TEMPLATE.replaceAll(/\{\{(?<key>\w+)\}\}/gu, (placeholder, key: string) => values[key] ?? placeholder);
}
