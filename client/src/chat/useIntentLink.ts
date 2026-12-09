import { useAtomValue, useSetAtom } from 'jotai';

import { useSetInputType } from 'src/chat/input';
import { useChatInputFocus } from 'src/chat/inputFocus';
import { useSocket } from 'src/chat/socket/useSocket';
import { INPUT_TYPE } from 'src/constants';
import { incognitoState } from 'src/store/chat';
import { defaultInputValueState } from 'src/store/input';

/** The link that was clicked: the attributes of the `:intent-link[...]{...}` markdown directive. */
type IntentLink = {
  /** Whether the input is sent at once, rather than put in the chat input. */
  autoSend: boolean;
  input: string;
  payload?: string | undefined;
};

/**
 * Handles a click on an intent link: sends its input to the bot, or puts it in the chat input and focuses it.
 * In incognito mode the conversation is only read: no handler, so the links render as plain text rather than
 * open the default form or fill an input that cannot be sent.
 * @returns the handler of the clicks, or null in incognito mode
 */
function useIntentLink(): ((link: IntentLink) => void) | null {
  const setInput = useSetAtom(defaultInputValueState);
  const setInputType = useSetInputType();
  const focusChatInput = useChatInputFocus();
  const { sendDefaultMessage } = useSocket();
  const isIncognito = useAtomValue(incognitoState);

  if (isIncognito) return null;

  return ({ autoSend, input, payload }: IntentLink) => {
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
}

export default useIntentLink;
