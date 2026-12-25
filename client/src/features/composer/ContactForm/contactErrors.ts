import type { ParseKeys } from 'i18next';

import * as z from 'zod/mini';

export type ContactFieldName = 'body' | 'email' | 'name';

type ContactValues = Record<ContactFieldName, string>;

export type ContactErrors = Partial<Record<ContactFieldName, ParseKeys | undefined>>;

/** The API makes the same check, then looks for the mail server of the address. */
const addressSchema = z.email();

export function validateContact({ body, email, name }: ContactValues): ContactErrors {
  const errors: ContactErrors = {};
  if (!name.trim()) errors.name = 'Enter your name';
  if (!email.trim()) errors.email = 'Enter your address';
  else if (!addressSchema.safeParse(email.trim()).success) errors.email = 'This address is not valid';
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
