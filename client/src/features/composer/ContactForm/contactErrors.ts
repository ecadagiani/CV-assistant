import type { ParseKeys } from 'i18next';

import { emailRegex } from 'src/constants/regex';

export type ContactFieldName = 'body' | 'email' | 'name';

type ContactValues = Record<ContactFieldName, string>;

/** The key of the text that says what is wrong, by field. */
export type ContactErrors = Partial<Record<ContactFieldName, ParseKeys | undefined>>;

/** The whole text must be an address: the expression alone also finds one among other words. */
const isAddress = (text: string): boolean => emailRegex.exec(text)?.[0] === text;

export function validateContact({ body, email, name }: ContactValues): ContactErrors {
  const errors: ContactErrors = {};
  if (!name.trim()) errors.name = 'Enter your name';
  if (!email.trim()) errors.email = 'Enter your address';
  else if (!isAddress(email.trim())) errors.email = 'This address is not valid';
  if (!body.trim()) errors.body = 'Write your message';
  return errors;
}

type FormProgress = {
  /** The server refused the address that the field still holds. */
  isAddressRefused: boolean;
  isAddressVisited: boolean;
  isSendTried: boolean;
};

/** Before the first try to send, an empty field is no error: the visitor may not have reached it yet. */
export function getShownErrors(
  values: ContactValues,
  { isAddressRefused, isAddressVisited, isSendTried }: FormProgress,
): ContactErrors {
  const errors = validateContact(values);
  const shownErrors = isSendTried ? errors : {};
  if (isAddressRefused) return { ...shownErrors, email: 'This address is not accepted' };
  if (isAddressVisited && values.email.trim() !== '') return { ...shownErrors, email: errors.email };
  return shownErrors;
}
