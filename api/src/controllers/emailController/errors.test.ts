import { describe, expect, it } from 'vitest';

import {
  InvalidEmailAddressError,
  InvalidEmailFormatError,
  TooManyContactsError,
  TooManyEmailsError,
} from './errors.ts';

describe('the errors of the contact form', () => {
  it.each([
    ['InvalidEmailAddressError', new InvalidEmailAddressError()],
    ['InvalidEmailFormatError', new InvalidEmailFormatError()],
    ['TooManyContactsError', new TooManyContactsError()],
    ['TooManyEmailsError', new TooManyEmailsError()],
  ])('should carry the name %s, which the chat stores', (name, error) => {
    expect(error.name).toBe(name);
  });
});
