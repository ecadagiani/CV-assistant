import type { ReactNode } from 'react';

import { useSetAtom } from 'jotai';

import { useChatInputFocus, useSetInputType } from 'src/chat/inputFocus';
import { useSocket } from 'src/chat/socket/useSocket';
import { INPUT_TYPE } from 'src/constants';
import { defaultInputValueState } from 'src/store/input';

import { IntentLinkButton } from './styles';

/** The attributes of the `:intent-link[...]{...}` markdown directive: all strings. */
type IntentLinkProps = {
  autoSend?: string | undefined;
  children?: ReactNode;
  input: string;
  payload?: string | undefined;
};

function IntentLink({ autoSend: autoSendAttribute = 'true', children, input, payload }: IntentLinkProps) {
  const autoSend = autoSendAttribute === 'true';
  const setInput = useSetAtom(defaultInputValueState);
  const setInputType = useSetInputType();
  const focusChatInput = useChatInputFocus();
  const { sendDefaultMessage } = useSocket();

  const onClick = () => {
    setInputType(INPUT_TYPE.DEFAULT);
    if (autoSend) {
      sendDefaultMessage({ payload, text: input });
      // If we send an message, reset the input to make like the form submit
      setInput({ payload: '', value: '' });
    } else {
      setInput({ payload, value: input });
      focusChatInput();
    }
  };

  return (
    <IntentLinkButton onClick={onClick} type="button">
      {children}
    </IntentLinkButton>
  );
}

export default IntentLink;
