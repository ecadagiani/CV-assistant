import { describe, expect, it } from 'vitest';

import { INPUT_TYPE } from '../../../constants.ts';
import { contactForm } from './contactForm.ts';

describe('contactForm', () => {
  it('opens its form and adds no response', () => {
    expect(contactForm.build({}, 'en')).toStrictEqual([]);
    expect(contactForm.input?.()).toMatchObject({ type: INPUT_TYPE.CONTACT_SIMPLE });
  });
});
