import type { ReactNode } from 'react';

import { useSetAtom } from 'jotai';
import { useCallback } from 'react';

import { INPUT_TYPE } from 'src/constants';
import { useChatInputFocus, useSetInputType } from 'src/hooks/inputHooks';
import { useSocket } from 'src/hooks/useSocket';
import { defaultInputValueState } from 'src/store/input';

import { IntentLinkButton } from './styles';

/** The attributes of the `:intent-link[...]{...}` markdown directive: all strings. */
interface IntentLinkProps {
  autoSend?: string | undefined;
  children?: ReactNode;
  input: string;
  payload?: string | undefined;
}

function IntentLink({ autoSend: autoSendAttribute = 'true', children, input, payload }: IntentLinkProps) {
  const autoSend = autoSendAttribute === 'true';
  const setInput = useSetAtom(defaultInputValueState);
  const setInputType = useSetInputType();
  const focusChatInput = useChatInputFocus();
  const { sendDefaultMessage } = useSocket();

  const onClick = useCallback(() => {
    setInputType(INPUT_TYPE.DEFAULT);
    if (autoSend) {
      sendDefaultMessage({ payload, text: input });
      // If we send an message, reset the input to make like the form submit
      setInput({ payload: '', value: '' });
    } else {
      setInput({ payload, value: input });
      focusChatInput();
    }
  }, [setInputType, setInput, sendDefaultMessage, focusChatInput, input, autoSend, payload]);

  return (
    <IntentLinkButton onClick={onClick} type="button">
      {children}
    </IntentLinkButton>
  );
}

export default IntentLink;
