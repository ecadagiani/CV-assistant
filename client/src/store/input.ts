import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import type { ChatInput } from 'contract/payloads';

import { INPUT_TYPE } from 'src/constants';

export const inputTypeState = atomWithReset<ChatInput>({
  data: {},
  type: INPUT_TYPE.DEFAULT,
});

/** Text typed in the default form: { value, payload } */
export const defaultInputValueState = atom<{ payload?: string | undefined; value: string }>({ value: '' });

/** Fields typed in the contact form: { body, email, name } */
export const contactInputValueState = atom({ body: '', email: '', name: '' });
