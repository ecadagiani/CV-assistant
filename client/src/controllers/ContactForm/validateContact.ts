import type { ParseKeys } from 'i18next';

import { emailRegex } from 'src/constants/regex';

export type ContactFieldName = 'body' | 'email' | 'name';

/** The key of the text that says what is wrong, by field. */
export type ContactErrors = Partial<Record<ContactFieldName, ParseKeys | undefined>>;

/** The whole text is an address: the expression alone also finds one among other words. */
const isAddress = (text: string): boolean => emailRegex.exec(text)?.[0] === text;

/** Gives an empty object when the message can leave. */
export function validateContact({ body, email, name }: Record<ContactFieldName, string>): ContactErrors {
  const errors: ContactErrors = {};
  if (!name.trim()) errors.name = 'Enter your name';
  if (!email.trim()) errors.email = 'Enter your address';
  else if (!isAddress(email.trim())) errors.email = 'This address is not valid';
  if (!body.trim()) errors.body = 'Write your message';
  return errors;
}
