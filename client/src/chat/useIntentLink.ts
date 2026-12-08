import { useSetAtom } from 'jotai';

import { useSetInputType } from 'src/chat/input';
import { useChatInputFocus } from 'src/chat/inputFocus';
import { useSocket } from 'src/chat/socket/useSocket';
import { INPUT_TYPE } from 'src/constants';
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
 * @returns the handler of the clicks
 */
function useIntentLink(): (link: IntentLink) => void {
  const setInput = useSetAtom(defaultInputValueState);
  const setInputType = useSetInputType();
  const focusChatInput = useChatInputFocus();
  const { sendDefaultMessage } = useSocket();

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
