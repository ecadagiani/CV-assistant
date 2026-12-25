import { z } from 'zod';

import { INPUTS } from '../../../constants.ts';
import { defineLayout } from './types.ts';

export const contactForm = defineLayout({
  build: () => [],
  description:
    'Opens the form that sends an email to Eden, in place of the text field. Call it when the visitor wants to write to him, hire him or ask him something directly.',
  input: () => INPUTS.CONTACT_SIMPLE({}),
  marker: () => '<contact_form/>',
  name: 'contact_form',
  parametersSchema: z.strictObject({}),
});
