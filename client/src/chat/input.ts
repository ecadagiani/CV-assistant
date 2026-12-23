import { useSetAtom } from 'jotai';

import type { ChatInput } from '@cv-assistant/contract/payloads.ts';

import { inputTypeState } from 'src/store/input';

/** Changes the form on the page without a word of the server: what the visitor typed in both stays. */
export const useSetInputType = () => {
  const setInput = useSetAtom(inputTypeState);
  return (type: ChatInput['type']) => {
    setInput({ data: {}, type });
  };
};
