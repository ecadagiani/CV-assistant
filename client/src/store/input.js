import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import { INPUT_TYPE } from 'src/constants';

export const inputTypeState = atomWithReset({
  data: {},
  type: INPUT_TYPE.DEFAULT,
});

/** Text typed in the default form: { value, payload } */
export const defaultInputValueState = atom({ value: '' });

/** Fields typed in the contact form: { body, email, name } */
export const contactInputValueState = atom({ body: '', email: '', name: '' });
