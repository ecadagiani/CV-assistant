import { useSetAtom } from 'jotai';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { showInputState } from 'src/store/input';

export const useSetInputType = () => {
  const setInput = useSetAtom(showInputState);
  return (inputType: ChatInput['type'], data: ChatInput['data'] = {}) => {
    // The caller pairs the type of the form with the data of that form
    setInput({ data, type: inputType } as ChatInput);
  };
};
