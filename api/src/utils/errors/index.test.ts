/** The errors of the contact form: errorChat and execActions pick the response by their name. */
import { describe, expect, it } from 'vitest';

import { ERROR_CODES } from '../../constants.ts';
import {
  InvalidEmailAddressError,
  InvalidEmailFormatError,
  TooManyEmailsSendedAtTime,
  TooManySimpleContactByUser,
} from './index.ts';

describe('errors', () => {
  it.each<[Error, string, string]>([
    [new InvalidEmailFormatError(), ERROR_CODES.INVALID_EMAIL_FORMAT_ERROR, 'Invalid email format'],
    [new InvalidEmailAddressError(), ERROR_CODES.INVALID_EMAIL_ADDRESS_ERROR, 'Invalid email address'],
    [new TooManyEmailsSendedAtTime(), ERROR_CODES.TOO_MANY_EMAILS_SENDED_AT_TIME, 'Too many emails sended at time'],
    [new TooManySimpleContactByUser(), ERROR_CODES.TOO_MANY_SIMPLE_CONTACT_BY_USER, 'Too many simple contact by user'],
  ])('%o is an Error named after its error code', (error, name, message) => {
    expect(error).toBeInstanceOf(Error);
    expect(error).toMatchObject({ message, name });
  });
});
