import { describe, expect, it } from 'vitest';

import { getShownErrors, validateContact } from './contactErrors';

describe('validateContact', () => {
  it('should name each field when they are all blank', () => {
    expect(validateContact({ body: '', email: ' ', name: '  ' })).toStrictEqual({
      body: 'Write your message',
      email: 'Enter your address',
      name: 'Enter your name',
    });
  });

  it.each([
    'sam@example.test',
    'SAM@example.test',
    "o'neil@example.test",
    'sam.visitor+cv@mail.example.test',
    '  sam@example.test ',
  ])('should find no error when the address is "%s"', (email) => {
    expect(validateContact({ body: 'Hello', email, name: 'Sam' })).toStrictEqual({});
  });

  it.each(['sam', 'sam@example', 'sam@example.t', 'sam@@example.test', 'sam visitor@example.test', 'sam@[192.0.2.1]'])(
    'should refuse the address when it is "%s"',
    (email) => {
      expect(validateContact({ body: 'Hello', email, name: 'Sam' })).toStrictEqual({
        email: 'This address is not valid',
      });
    },
  );
});

describe('getShownErrors', () => {
  it('should show nothing when the visitor has just come to the form', () => {
    expect(
      getShownErrors(
        { body: '', email: '', name: '' },
        { isAddressRefused: false, isAddressVisited: false, isSendTried: false },
      ),
    ).toStrictEqual({});
  });

  it('should show every error when the visitor tries to send', () => {
    expect(
      getShownErrors(
        { body: '', email: 'sam@example', name: '' },
        { isAddressRefused: false, isAddressVisited: false, isSendTried: true },
      ),
    ).toStrictEqual({
      body: 'Write your message',
      email: 'This address is not valid',
      name: 'Enter your name',
    });
  });

  it('should show the error of the address alone when the visitor leaves its field', () => {
    expect(
      getShownErrors(
        { body: '', email: 'sam@example', name: '' },
        { isAddressRefused: false, isAddressVisited: true, isSendTried: false },
      ),
    ).toStrictEqual({ email: 'This address is not valid' });
  });

  it('should show nothing when the visitor empties the address that they had left', () => {
    expect(
      getShownErrors(
        { body: '', email: ' ', name: '' },
        { isAddressRefused: false, isAddressVisited: true, isSendTried: false },
      ),
    ).toStrictEqual({});
  });

  it('should show that the address is not accepted when the server refuses it', () => {
    expect(
      getShownErrors(
        { body: 'Hello', email: 'sam@example.test', name: 'Sam' },
        { isAddressRefused: true, isAddressVisited: true, isSendTried: true },
      ),
    ).toStrictEqual({ email: 'This address is not accepted' });
  });
});
