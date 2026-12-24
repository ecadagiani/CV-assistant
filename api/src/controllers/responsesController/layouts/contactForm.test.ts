import { describe, expect, it } from 'vitest';

import { contactForm } from './contactForm.ts';

describe('contactForm', () => {
  it('should open an empty form in place of the text field', () => {
    const input = contactForm.input?.();

    expect(input).toStrictEqual({
      data: { body: undefined, email: undefined, name: undefined },
      type: 'CONTACT_SIMPLE',
    });
  });

  it('should add no response', () => {
    const responses = contactForm.build({}, 'en');

    expect(responses).toStrictEqual([]);
  });
});
