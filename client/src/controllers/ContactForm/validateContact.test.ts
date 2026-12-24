import { describe, expect, it } from 'vitest';

import { validateContact } from './validateContact.ts';

const VALID = { body: 'Hello', email: 'sam@example.test', name: 'Sam' };

describe('validateContact', () => {
  it('names each field that is empty or blank', () => {
    expect(validateContact({ body: '', email: ' ', name: '  ' })).toStrictEqual({
      body: 'Write your message',
      email: 'Enter your address',
      name: 'Enter your name',
    });
  });

  it.each(['sam@example.test', 'SAM@example.test', 'sam.visitor+cv@mail.example.test', '  sam@example.test '])(
    'accepts the address "%s"',
    (email) => {
      expect(validateContact({ ...VALID, email })).toStrictEqual({});
    },
  );

  it.each(['sam', 'sam@example', 'sam@@example.test', 'sam visitor@example.test'])('refuses "%s"', (email) => {
    expect(validateContact({ ...VALID, email })).toStrictEqual({ email: 'This address is not valid' });
  });
});
